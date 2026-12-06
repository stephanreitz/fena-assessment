import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOrder } from '../src/create-order';
import { createDb } from '../src/db';
import { expireOrderIfDue, expireUnpaidOrders } from '../src/expire-orders';
import { payOrder } from '../src/pay-order';

const db = createDb();

beforeAll(async () => {
  await db.$queryRaw`SELECT 1`;
});

afterAll(async () => {
  await db.$disconnect();
});

async function reset() {
  await db.idempotencyRecord.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.discountCoupon.updateMany({ data: { usedAt: null } });
  await db.product.updateMany({
    where: { name: 'Ceramic Mug Set' },
    data: { inStock: 100 },
  });
}

async function mugId() {
  const product = await db.product.findFirstOrThrow({ where: { name: 'Ceramic Mug Set' } });
  return product.id;
}

describe('expireUnpaidOrders (D-10, A-12, A-13)', () => {
  it('expires a due order, restores stock and coupon, increments abandoned', async () => {
    await reset();
    const mug = await mugId();
    const stockBefore = (
      await db.product.findUniqueOrThrow({ where: { id: mug } })
    ).inStock;
    const customerBefore = await db.customer.findUniqueOrThrow({
      where: { email: 'declan.ie@example.com' },
    });

    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug, quantity: 2 }],
      couponCode: 'WELCOME10',
      idempotencyKey: 'expire-1',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    await db.order.update({
      where: { id: created.order.id },
      data: { expiresAt: new Date('2020-01-01T00:00:00.000Z') },
    });

    const pass = await expireUnpaidOrders(db, new Date('2026-12-06T12:00:00.000Z'));
    expect(pass.expired).toBe(1);

    const order = await db.order.findUniqueOrThrow({ where: { id: created.order.id } });
    expect(order).toMatchObject({
      orderStatus: 'cancelled',
      paymentStatus: 'expired',
    });

    const stockAfter = (await db.product.findUniqueOrThrow({ where: { id: mug } })).inStock;
    expect(stockAfter).toBe(stockBefore);

    const coupon = await db.discountCoupon.findFirstOrThrow({
      where: { code: 'WELCOME10', customer: { email: 'declan.ie@example.com' } },
    });
    expect(coupon.usedAt).toBeNull();

    const customerAfter = await db.customer.findUniqueOrThrow({
      where: { email: 'declan.ie@example.com' },
    });
    expect(customerAfter.abandonedOrdersCount).toBe(
      customerBefore.abandonedOrdersCount + 1,
    );
  });

  it('does nothing on a second pass (idempotent side effects)', async () => {
    await reset();
    const mug = await mugId();
    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug, quantity: 1 }],
      idempotencyKey: 'expire-2',
    });
    if (!created.ok) throw new Error('create failed');

    await db.order.update({
      where: { id: created.order.id },
      data: { expiresAt: new Date('2020-01-01T00:00:00.000Z') },
    });

    const now = new Date('2026-12-06T12:00:00.000Z');
    expect(await expireOrderIfDue(db, created.order.id, now)).toBe(true);
    const stockAfterFirst = (
      await db.product.findUniqueOrThrow({ where: { id: mug } })
    ).inStock;

    expect(await expireOrderIfDue(db, created.order.id, now)).toBe(false);
    const stockAfterSecond = (
      await db.product.findUniqueOrThrow({ where: { id: mug } })
    ).inStock;
    expect(stockAfterSecond).toBe(stockAfterFirst);
  });

  it('does not expire a paid order', async () => {
    await reset();
    const mug = await mugId();
    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug, quantity: 1 }],
      idempotencyKey: 'expire-paid',
    });
    if (!created.ok) throw new Error('create failed');

    const paid = await payOrder(db, {
      email: 'declan.ie@example.com',
      orderId: created.order.id,
      result: 'success',
    });
    expect(paid.ok).toBe(true);

    await db.order.update({
      where: { id: created.order.id },
      data: { expiresAt: new Date('2020-01-01T00:00:00.000Z') },
    });

    expect(
      await expireOrderIfDue(db, created.order.id, new Date('2026-12-06T12:00:00.000Z')),
    ).toBe(false);
  });
});
