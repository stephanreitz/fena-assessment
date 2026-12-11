import { afterAll, describe, expect, it } from 'vitest';
import { createDatabase } from '../src/core/adapters/postgres-database';
import { createOrder } from '../src/core/use-cases/create-order';
import { expireOrderIfDue, expireUnpaidOrders } from '../src/core/use-cases/expire-orders';
import { payOrder } from '../src/core/use-cases/pay-order';
import { TEST_DATABASE_URL } from './test-database';
import {
  clearOrders,
  couponUsedAt,
  customerCounters,
  orderRow,
  productIdByName,
  resetCouponUsage,
  setExpiresAt,
  setStockByName,
  stockOf,
} from './helpers';

const db = createDatabase(TEST_DATABASE_URL);

afterAll(async () => {
  await db.close();
});

async function reset() {
  await clearOrders(db);
  await resetCouponUsage(db);
  await setStockByName(db, 'Ceramic Mug Set', 100);
}

describe('expireUnpaidOrders', () => {
  it('expires a due order, restores stock and coupon, increments abandoned', async () => {
    await reset();
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const stockBefore = await stockOf(db, mug);
    const customerBefore = await customerCounters(db, 'declan.ie@example.com');

    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug, quantity: 2 }],
      couponCode: 'WELCOME10',
      idempotencyKey: 'expire-1',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    await setExpiresAt(db, created.order.id, new Date('2020-01-01T00:00:00.000Z'));

    const pass = await expireUnpaidOrders(db, new Date('2026-12-06T12:00:00.000Z'));
    expect(pass.expired).toBe(1);

    const order = await orderRow(db, created.order.id);
    expect(order).toMatchObject({
      orderStatus: 'cancelled',
      paymentStatus: 'expired',
    });

    expect(await stockOf(db, mug)).toBe(stockBefore);
    expect(await couponUsedAt(db, 'declan.ie@example.com', 'WELCOME10')).toBeNull();

    const customerAfter = await customerCounters(db, 'declan.ie@example.com');
    expect(customerAfter.abandonedOrdersCount).toBe(customerBefore.abandonedOrdersCount + 1);
  });

  it('does nothing on a second pass (idempotent side effects)', async () => {
    await reset();
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const created = await createOrder(db, {
      email: 'declan.ie@example.com',
      items: [{ productId: mug, quantity: 1 }],
      idempotencyKey: 'expire-2',
    });
    if (!created.ok) throw new Error('create failed');

    await setExpiresAt(db, created.order.id, new Date('2020-01-01T00:00:00.000Z'));

    const now = new Date('2026-12-06T12:00:00.000Z');
    expect(await expireOrderIfDue(db, created.order.id, now)).toBe(true);
    const stockAfterFirst = await stockOf(db, mug);

    expect(await expireOrderIfDue(db, created.order.id, now)).toBe(false);
    expect(await stockOf(db, mug)).toBe(stockAfterFirst);
  });

  it('does not expire a paid order', async () => {
    await reset();
    const mug = await productIdByName(db, 'Ceramic Mug Set');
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

    await setExpiresAt(db, created.order.id, new Date('2020-01-01T00:00:00.000Z'));

    expect(await expireOrderIfDue(db, created.order.id, new Date('2026-12-06T12:00:00.000Z'))).toBe(
      false,
    );
  });
});
