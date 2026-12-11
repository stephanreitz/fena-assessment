import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase } from '../src/core/adapters/postgres-database';
import { createOrder } from '../src/core/use-cases/create-order';
import { TEST_DATABASE_URL } from './test-database';
import { clearOrders, productIdByName, setStockByName } from './helpers';

// The order keeps a snapshot of the coupon it used (code and percentage), so it stays correct
// even if the coupon changes or is deleted later. The database guards that snapshot.

const db = createDatabase(TEST_DATABASE_URL);
const EMAIL = 'declan.ie@example.com';

afterAll(async () => {
  await db.query(`DELETE FROM "DiscountCoupon" WHERE code = 'TEMP5'`);
  await db.close();
});

async function orderWithTempCoupon(key: string): Promise<string> {
  await db.query(
    `INSERT INTO "DiscountCoupon" ("customerId", code, "discountPercentage")
     SELECT id, 'TEMP5', 5 FROM "Customer" WHERE email = $1`,
    [EMAIL],
  );
  const mug = await productIdByName(db, 'Ceramic Mug Set');
  const created = await createOrder(db, {
    email: EMAIL,
    items: [{ productId: mug, quantity: 1 }],
    couponCode: 'TEMP5',
    idempotencyKey: key,
  });
  if (!created.ok) throw new Error(`create failed: ${created.code}`);
  return created.order.id;
}

describe('order coupon snapshot', () => {
  beforeEach(async () => {
    await clearOrders(db);
    await db.query(`DELETE FROM "DiscountCoupon" WHERE code = 'TEMP5'`);
    await setStockByName(db, 'Ceramic Mug Set', 100);
  });

  it('keeps the code and percentage when the coupon is deleted later', async () => {
    const orderId = await orderWithTempCoupon('snapshot-kept');
    await db.query(`DELETE FROM "DiscountCoupon" WHERE code = 'TEMP5'`);

    const { rows } = await db.query<{
      couponId: string | null;
      couponCode: string | null;
      couponDiscountPercentage: number | null;
    }>(`SELECT "couponId", "couponCode", "couponDiscountPercentage" FROM "Order" WHERE id = $1`, [
      orderId,
    ]);
    expect(rows[0]).toEqual({ couponId: null, couponCode: 'TEMP5', couponDiscountPercentage: 5 });
  });

  it('rejects a coupon code without its percentage', async () => {
    const orderId = await orderWithTempCoupon('snapshot-half');
    await expect(
      db.query(`UPDATE "Order" SET "couponDiscountPercentage" = NULL WHERE id = $1`, [orderId]),
    ).rejects.toThrow(/Order_coupon_snapshot_check/);
  });

  it('rejects a coupon link without the snapshot', async () => {
    const orderId = await orderWithTempCoupon('snapshot-missing');
    await expect(
      db.query(
        `UPDATE "Order" SET "couponCode" = NULL, "couponDiscountPercentage" = NULL WHERE id = $1`,
        [orderId],
      ),
    ).rejects.toThrow(/Order_coupon_snapshot_check/);
  });
});
