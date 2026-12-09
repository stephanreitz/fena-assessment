import type { Category, Country, Currency } from '../domain/pricing';
import type { Queryable } from '../ports/database';
import { maybeRow, rowsOf } from './rows';

// Customers, products, coupons and stock. SQL is PostgreSQL; the use cases never see it.

export type CustomerRecord = {
  id: string;
  email: string;
  orderCurrency: Currency;
  deliveryCountry: Country;
};

export type ProductRecord = {
  id: string;
  name: string;
  shortDescription: string;
  category: Category;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  gbpMinor: number | null;
  eurMinor: number | null;
};

export type CouponRecord = {
  id: string;
  code: string;
  expired: boolean;
  usedAt: Date | null;
  discountPercentage: number;
  category: Category;
};

export function findCustomerByEmail(db: Queryable, email: string): Promise<CustomerRecord | null> {
  return maybeRow<CustomerRecord>(
    db,
    `SELECT id, email, "orderCurrency", "deliveryCountry" FROM "Customer" WHERE email = $1`,
    [email],
  );
}

export function listProducts(db: Queryable): Promise<ProductRecord[]> {
  return rowsOf<ProductRecord>(
    db,
    `SELECT id, name, "shortDescription", category, "inStock", "allowSellingWhenOutOfStock",
            "gbpMinor", "eurMinor"
       FROM "Product"
      ORDER BY name ASC`,
  );
}

export function findProductsByIds(db: Queryable, ids: string[]): Promise<ProductRecord[]> {
  return rowsOf<ProductRecord>(
    db,
    `SELECT id, name, "shortDescription", category, "inStock", "allowSellingWhenOutOfStock",
            "gbpMinor", "eurMinor"
       FROM "Product"
      WHERE id = ANY($1::uuid[])`,
    [ids],
  );
}

export function findStockLevel(
  db: Queryable,
  productId: string,
): Promise<{ name: string; inStock: number } | null> {
  return maybeRow<{ name: string; inStock: number }>(
    db,
    `SELECT name, "inStock" FROM "Product" WHERE id = $1`,
    [productId],
  );
}

/**
 * Conditional decrement (A-06): succeeds only when the product can be sold in that quantity.
 * Returns false when stock is short, so the caller can roll the transaction back.
 */
export async function reserveStock(
  db: Queryable,
  productId: string,
  quantity: number,
): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE "Product"
        SET "inStock" = "inStock" - $2
      WHERE id = $1
        AND ("allowSellingWhenOutOfStock" OR "inStock" >= $2)`,
    [productId, quantity],
  );
  return rowCount === 1;
}

/** Puts stock back after a refund or an expired payment window. */
export async function releaseStock(
  db: Queryable,
  productId: string,
  quantity: number,
): Promise<void> {
  await db.query(`UPDATE "Product" SET "inStock" = "inStock" + $2 WHERE id = $1`, [
    productId,
    quantity,
  ]);
}

export function findCouponForCustomer(
  db: Queryable,
  customerId: string,
  code: string,
): Promise<CouponRecord | null> {
  return maybeRow<CouponRecord>(
    db,
    `SELECT id, code, expired, "usedAt", "discountPercentage", category
       FROM "DiscountCoupon"
      WHERE "customerId" = $1 AND code = $2`,
    [customerId, code],
  );
}

/** Single use (A-07): marks the coupon only if nobody has used it yet. */
export async function markCouponUsed(db: Queryable, couponId: string, now: Date): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE "DiscountCoupon" SET "usedAt" = $2 WHERE id = $1 AND "usedAt" IS NULL`,
    [couponId, now],
  );
  return rowCount === 1;
}

/** Expired payment window: the coupon can be used again. */
export async function releaseCoupon(db: Queryable, couponId: string): Promise<void> {
  await db.query(`UPDATE "DiscountCoupon" SET "usedAt" = NULL WHERE id = $1`, [couponId]);
}

export async function incrementCompletedOrders(db: Queryable, customerId: string): Promise<void> {
  await db.query(
    `UPDATE "Customer" SET "completedOrdersCount" = "completedOrdersCount" + 1 WHERE id = $1`,
    [customerId],
  );
}

export async function incrementAbandonedOrders(db: Queryable, customerId: string): Promise<void> {
  await db.query(
    `UPDATE "Customer" SET "abandonedOrdersCount" = "abandonedOrdersCount" + 1 WHERE id = $1`,
    [customerId],
  );
}
