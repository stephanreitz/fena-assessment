import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOrder } from '../src/create-order';
import { createDb } from '../src/db';
import { dispatchPendingEmails } from '../src/dispatch-emails';
import { createSimulatedEmailProvider } from '../src/email-provider';
import { expireOrderIfDue } from '../src/expire-orders';
import { payOrder } from '../src/pay-order';

const db = createDb();

beforeAll(async () => {
  await db.$queryRaw`SELECT 1`;
});

afterAll(async () => {
  await db.$disconnect();
});

async function resetOrders() {
  await db.emailOutbox.deleteMany();
  await db.idempotencyRecord.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
}

describe('stock concurrency (D-19 scenario 3, D-14)', () => {
  it('only one of two simultaneous buys of the last unit succeeds', async () => {
    await resetOrders();
    const mug = await db.product.findFirstOrThrow({ where: { name: 'Ceramic Mug Set' } });
    await db.product.update({ where: { id: mug.id }, data: { inStock: 1 } });

    const [a, b] = await Promise.all([
      createOrder(db, {
        email: 'declan.ie@example.com',
        items: [{ productId: mug.id, quantity: 1 }],
        idempotencyKey: 'stock-race-a',
      }),
      createOrder(db, {
        email: 'alice.gb@example.com',
        items: [{ productId: mug.id, quantity: 1 }],
        idempotencyKey: 'stock-race-b',
      }),
    ]);

    const wins = [a, b].filter((r) => r.ok);
    const losses = [a, b].filter((r) => !r.ok);
    expect(wins).toHaveLength(1);
    expect(losses).toHaveLength(1);
    const loss = losses[0];
    expect(loss && !loss.ok && loss.code).toBe('INSUFFICIENT_STOCK');

    const stock = (await db.product.findUniqueOrThrow({ where: { id: mug.id } })).inStock;
    expect(stock).toBe(0);
  });

  it('creates when allowSellingWhenOutOfStock even at zero stock', async () => {
    await resetOrders();
    const product = await db.product.findFirstOrThrow({
      where: { name: 'Pre-order Monitor' },
    });
    await db.product.update({ where: { id: product.id }, data: { inStock: 0 } });

    const created = await createOrder(db, {
      email: 'alice.gb@example.com',
      items: [{ productId: product.id, quantity: 1 }],
      idempotencyKey: 'oversell-1',
    });
    expect(created.ok).toBe(true);
    const stock = (await db.product.findUniqueOrThrow({ where: { id: product.id } })).inStock;
    expect(stock).toBe(-1);
  });

  // Prisma $transaction commits on a normal return — ok:false after decrement
  // must abort (throw) or earlier lines leak stock.
  it('rolls back earlier line stock when a later line loses the race', async () => {
    await resetOrders();
    const mug = await db.product.findFirstOrThrow({ where: { name: 'Ceramic Mug Set' } });
    const lamp = await db.product.findFirstOrThrow({
      where: { name: 'Designer Floor Lamp' },
    });
    await db.product.update({ where: { id: mug.id }, data: { inStock: 100 } });
    await db.product.update({ where: { id: lamp.id }, data: { inStock: 1 } });

    // Mug first so the loser decrements it before failing on the lamp.
    const items = [
      { productId: mug.id, quantity: 1 },
      { productId: lamp.id, quantity: 1 },
    ];
    const [a, b] = await Promise.all([
      createOrder(db, {
        email: 'declan.ie@example.com',
        items,
        idempotencyKey: 'stock-rollback-a',
      }),
      createOrder(db, {
        email: 'alice.gb@example.com',
        items,
        idempotencyKey: 'stock-rollback-b',
      }),
    ]);

    expect([a, b].filter((r) => r.ok)).toHaveLength(1);
    const loss = [a, b].find((r) => !r.ok);
    expect(loss && !loss.ok && loss.code).toBe('INSUFFICIENT_STOCK');

    const mugStock = (await db.product.findUniqueOrThrow({ where: { id: mug.id } })).inStock;
    const lampStock = (await db.product.findUniqueOrThrow({ where: { id: lamp.id } })).inStock;
    expect(lampStock).toBe(0);
    expect(mugStock).toBe(99);
  });

  it('rolls back stock when the coupon is claimed by a concurrent create', async () => {
    await resetOrders();
    await db.discountCoupon.updateMany({
      where: { code: 'WELCOME10', customer: { email: 'declan.ie@example.com' } },
      data: { usedAt: null },
    });
    const mug = await db.product.findFirstOrThrow({ where: { name: 'Ceramic Mug Set' } });
    await db.product.update({ where: { id: mug.id }, data: { inStock: 100 } });

    const [a, b] = await Promise.all([
      createOrder(db, {
        email: 'declan.ie@example.com',
        items: [{ productId: mug.id, quantity: 1 }],
        couponCode: 'WELCOME10',
        idempotencyKey: 'coupon-rollback-a',
      }),
      createOrder(db, {
        email: 'declan.ie@example.com',
        items: [{ productId: mug.id, quantity: 1 }],
        couponCode: 'WELCOME10',
        idempotencyKey: 'coupon-rollback-b',
      }),
    ]);

    expect([a, b].filter((r) => r.ok)).toHaveLength(1);
    const loss = [a, b].find((r) => !r.ok);
    expect(loss && !loss.ok && loss.code).toBe('COUPON_ALREADY_USED');

    const mugStock = (await db.product.findUniqueOrThrow({ where: { id: mug.id } })).inStock;
    expect(mugStock).toBe(99);
  });
});

describe('pay vs expiry race (D-19 scenario 4)', () => {
  it('exactly one of concurrent pay-success and expire wins', async () => {
    await resetOrders();
    await db.product.updateMany({
      where: { name: 'Ceramic Mug Set' },
      data: { inStock: 100 },
    });
    const mug = await db.product.findFirstOrThrow({ where: { name: 'Ceramic Mug Set' } });
    const stockBefore = mug.inStock;
    const customerBefore = await db.customer.findUniqueOrThrow({
      where: { email: 'declan.ie@example.com' },
    });

    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug.id, quantity: 1 }],
      idempotencyKey: 'pay-expire-race',
    });
    if (!created.ok) throw new Error('create failed');

    // Pay sees now < expiresAt; expire sees now >= expiresAt. Both race on
    // the conditional updateMany (D-14); only one side effect path wins.
    const expiresAt = new Date('2026-12-06T11:00:00.000Z');
    await db.order.update({
      where: { id: created.order.id },
      data: { expiresAt },
    });
    const payNow = new Date('2026-12-06T10:59:00.000Z');
    const expireNow = new Date('2026-12-06T11:01:00.000Z');

    const [pay, expired] = await Promise.all([
      payOrder(db, {
        email: 'declan.ie@example.com',
        orderId: created.order.id,
        result: 'success',
        now: payNow,
      }),
      expireOrderIfDue(db, created.order.id, expireNow),
    ]);

    const payWon = pay.ok;
    const expireWon = expired === true;
    expect(payWon !== expireWon).toBe(true);

    const order = await db.order.findUniqueOrThrow({ where: { id: created.order.id } });
    const stockAfter = (await db.product.findUniqueOrThrow({ where: { id: mug.id } })).inStock;
    const customerAfter = await db.customer.findUniqueOrThrow({
      where: { email: 'declan.ie@example.com' },
    });

    if (payWon) {
      expect(order).toMatchObject({ paymentStatus: 'paid', orderStatus: 'completed' });
      expect(stockAfter).toBe(stockBefore - 1);
      expect(customerAfter.completedOrdersCount).toBe(customerBefore.completedOrdersCount + 1);
      expect(customerAfter.abandonedOrdersCount).toBe(customerBefore.abandonedOrdersCount);
    } else {
      expect(order).toMatchObject({ paymentStatus: 'expired', orderStatus: 'cancelled' });
      expect(stockAfter).toBe(stockBefore);
      expect(customerAfter.abandonedOrdersCount).toBe(customerBefore.abandonedOrdersCount + 1);
      expect(customerAfter.completedOrdersCount).toBe(customerBefore.completedOrdersCount);
    }
  });
});

describe('concurrent expire workers (D-19 scenario 5)', () => {
  it('two expire calls apply side effects only once', async () => {
    await resetOrders();
    await db.discountCoupon.updateMany({ data: { usedAt: null } });
    await db.product.updateMany({
      where: { name: 'Ceramic Mug Set' },
      data: { inStock: 100 },
    });
    const mug = await db.product.findFirstOrThrow({ where: { name: 'Ceramic Mug Set' } });
    const stockBefore = mug.inStock;
    const customerBefore = await db.customer.findUniqueOrThrow({
      where: { email: 'declan.ie@example.com' },
    });

    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug.id, quantity: 3 }],
      couponCode: 'WELCOME10',
      idempotencyKey: 'dual-expire',
    });
    if (!created.ok) throw new Error('create failed');

    await db.order.update({
      where: { id: created.order.id },
      data: { expiresAt: new Date('2020-01-01T00:00:00.000Z') },
    });
    const now = new Date('2026-12-06T12:00:00.000Z');

    const [a, b] = await Promise.all([
      expireOrderIfDue(db, created.order.id, now),
      expireOrderIfDue(db, created.order.id, now),
    ]);

    expect([a, b].filter(Boolean)).toHaveLength(1);

    const stockAfter = (await db.product.findUniqueOrThrow({ where: { id: mug.id } })).inStock;
    expect(stockAfter).toBe(stockBefore);

    const customerAfter = await db.customer.findUniqueOrThrow({
      where: { email: 'declan.ie@example.com' },
    });
    expect(customerAfter.abandonedOrdersCount).toBe(customerBefore.abandonedOrdersCount + 1);

    const coupon = await db.discountCoupon.findFirstOrThrow({
      where: { code: 'WELCOME10', customer: { email: 'declan.ie@example.com' } },
    });
    expect(coupon.usedAt).toBeNull();
  });
});

describe('concurrent email dispatch (D-19 scenario 6)', () => {
  it('two dispatchers send a pending outbox row only once', async () => {
    await resetOrders();
    await db.product.updateMany({
      where: { name: 'Ceramic Mug Set' },
      data: { inStock: 100 },
    });
    const mug = await db.product.findFirstOrThrow({ where: { name: 'Ceramic Mug Set' } });
    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug.id, quantity: 1 }],
      idempotencyKey: 'dual-email',
    });
    if (!created.ok) throw new Error('create failed');
    const paid = await payOrder(db, {
      email: 'declan.ie@example.com',
      orderId: created.order.id,
      result: 'success',
    });
    if (!paid.ok) throw new Error('pay failed');

    const provider = createSimulatedEmailProvider({ failTimes: 0 });
    const [r1, r2] = await Promise.all([
      dispatchPendingEmails(db, provider),
      dispatchPendingEmails(db, provider),
    ]);

    const sent = r1.sent + r2.sent;
    const claimed = r1.claimed + r2.claimed;
    expect(sent).toBe(1);
    expect(claimed).toBe(1);

    const outbox = await db.emailOutbox.findUniqueOrThrow({
      where: { orderId: created.order.id },
    });
    expect(outbox.status).toBe('sent');
  });
});
