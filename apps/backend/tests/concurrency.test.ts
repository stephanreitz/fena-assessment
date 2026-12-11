import { afterAll, describe, expect, it } from 'vitest';
import { createDatabase } from '../src/core/adapters/postgres-database';
import { createSimulatedEmailProvider } from '../src/core/adapters/simulated-email-provider';
import { createOrder } from '../src/core/use-cases/create-order';
import { dispatchPendingEmails } from '../src/core/use-cases/dispatch-emails';
import { expireOrderIfDue } from '../src/core/use-cases/expire-orders';
import { payOrder } from '../src/core/use-cases/pay-order';
import { TEST_DATABASE_URL } from './test-database';
import {
  clearOrders,
  couponUsedAt,
  customerCounters,
  orderRow,
  outboxRow,
  resetCouponUsage,
  setExpiresAt,
  setStockById,
  stockOf,
} from './helpers';

const db = createDatabase(TEST_DATABASE_URL);

afterAll(async () => {
  await db.close();
});

async function productByName(name: string) {
  const { rows } = await db.query<{ id: string; inStock: number }>(
    `SELECT id, "inStock" FROM "Product" WHERE name = $1`,
    [name],
  );
  if (!rows[0]) throw new Error(`missing seed product ${name}`);
  return rows[0];
}

describe('stock concurrency', () => {
  it('only one of two simultaneous buys of the last unit succeeds', async () => {
    await clearOrders(db);
    const mug = await productByName('Ceramic Mug Set');
    await setStockById(db, mug.id, 1);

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

    expect(await stockOf(db, mug.id)).toBe(0);
  });

  it('two simultaneous creates with the same Idempotency-Key make one order', async () => {
    await clearOrders(db);
    const mug = await productByName('Ceramic Mug Set');
    await setStockById(db, mug.id, 10);
    const input = {
      email: 'declan.ie@example.com',
      items: [{ productId: mug.id, quantity: 1 }],
      idempotencyKey: 'double-click',
    };

    const [a, b] = await Promise.all([createOrder(db, input), createOrder(db, input)]);

    expect(a.ok && b.ok).toBe(true);
    expect(a.ok && b.ok && a.order.id === b.order.id).toBe(true);
    expect([a, b].filter((r) => r.ok && r.reused)).toHaveLength(1);
    expect((await db.query('SELECT 1 FROM "Order"')).rowCount).toBe(1);
    expect(await stockOf(db, mug.id)).toBe(9);
  });

  it('creates when allowSellingWhenOutOfStock even at zero stock', async () => {
    await clearOrders(db);
    const product = await productByName('Pre-order Monitor');
    await setStockById(db, product.id, 0);

    const created = await createOrder(db, {
      email: 'alice.gb@example.com',
      items: [{ productId: product.id, quantity: 1 }],
      idempotencyKey: 'oversell-1',
    });
    expect(created.ok).toBe(true);
    expect(await stockOf(db, product.id)).toBe(-1);
  });

  // The transaction commits when its callback returns, so a losing create must throw to roll back
  // the stock it already decremented, or earlier lines would leak stock.
  it('rolls back earlier line stock when a later line loses the race', async () => {
    await clearOrders(db);
    const mug = await productByName('Ceramic Mug Set');
    const lamp = await productByName('Designer Floor Lamp');
    await setStockById(db, mug.id, 100);
    await setStockById(db, lamp.id, 1);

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

    expect(await stockOf(db, lamp.id)).toBe(0);
    expect(await stockOf(db, mug.id)).toBe(99);
  });

  it('rolls back stock when the coupon is claimed by a concurrent create', async () => {
    await clearOrders(db);
    await resetCouponUsage(db);
    const mug = await productByName('Ceramic Mug Set');
    await setStockById(db, mug.id, 100);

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

    expect(await stockOf(db, mug.id)).toBe(99);
  });
});

describe('pay vs expiry race', () => {
  it('exactly one of concurrent pay-success and expire wins', async () => {
    await clearOrders(db);
    const mug = await productByName('Ceramic Mug Set');
    await setStockById(db, mug.id, 100);
    const stockBefore = 100;
    const customerBefore = await customerCounters(db, 'declan.ie@example.com');

    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug.id, quantity: 1 }],
      idempotencyKey: 'pay-expire-race',
    });
    if (!created.ok) throw new Error('create failed');

    // Pay sees now < expiresAt; expire sees now >= expiresAt. Both race on
    // the conditional status update; only one side effect path wins.
    await setExpiresAt(db, created.order.id, new Date('2026-12-06T11:00:00.000Z'));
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

    const order = await orderRow(db, created.order.id);
    const stockAfter = await stockOf(db, mug.id);
    const customerAfter = await customerCounters(db, 'declan.ie@example.com');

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

describe('concurrent expire workers', () => {
  it('two expire calls apply side effects only once', async () => {
    await clearOrders(db);
    await resetCouponUsage(db);
    const mug = await productByName('Ceramic Mug Set');
    await setStockById(db, mug.id, 100);
    const stockBefore = 100;
    const customerBefore = await customerCounters(db, 'declan.ie@example.com');

    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug.id, quantity: 3 }],
      couponCode: 'WELCOME10',
      idempotencyKey: 'dual-expire',
    });
    if (!created.ok) throw new Error('create failed');

    await setExpiresAt(db, created.order.id, new Date('2020-01-01T00:00:00.000Z'));
    const now = new Date('2026-12-06T12:00:00.000Z');

    const [a, b] = await Promise.all([
      expireOrderIfDue(db, created.order.id, now),
      expireOrderIfDue(db, created.order.id, now),
    ]);

    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await stockOf(db, mug.id)).toBe(stockBefore);

    const customerAfter = await customerCounters(db, 'declan.ie@example.com');
    expect(customerAfter.abandonedOrdersCount).toBe(customerBefore.abandonedOrdersCount + 1);
    expect(await couponUsedAt(db, 'declan.ie@example.com', 'WELCOME10')).toBeNull();
  });
});

describe('concurrent email dispatch', () => {
  it('two dispatchers send a pending outbox row only once', async () => {
    await clearOrders(db);
    const mug = await productByName('Ceramic Mug Set');
    await setStockById(db, mug.id, 100);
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

    const provider = createSimulatedEmailProvider({ failTimes: 0, log: () => undefined });
    const [r1, r2] = await Promise.all([
      dispatchPendingEmails(db, provider),
      dispatchPendingEmails(db, provider),
    ]);

    expect(r1.sent + r2.sent).toBe(1);
    expect(r1.claimed + r2.claimed).toBe(1);

    const outbox = await outboxRow(db, created.order.id);
    expect(outbox.status).toBe('sent');
  });
});
