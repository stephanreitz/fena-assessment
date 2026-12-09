import type { Database, Queryable } from '../src/ports/database';

// Small SQL helpers shared by the tests. They read and set state directly, so the tests check the
// stored result rather than trusting the code under test to report it.

async function requireRow<T extends object>(
  db: Queryable,
  text: string,
  values: unknown[],
): Promise<T> {
  const { rows } = await db.query<T>(text, values);
  const row = rows[0];
  if (!row) throw new Error(`Expected a row for: ${text} ${JSON.stringify(values)}`);
  return row;
}

/** Removes every order; cascades remove their items, idempotency records and outbox rows. */
export async function clearOrders(db: Database): Promise<void> {
  await db.query('DELETE FROM "Order"');
}

export async function resetCouponUsage(db: Database): Promise<void> {
  await db.query('UPDATE "DiscountCoupon" SET "usedAt" = NULL');
}

export async function productIdByName(db: Database, name: string): Promise<string> {
  const row = await requireRow<{ id: string }>(db, 'SELECT id FROM "Product" WHERE name = $1', [
    name,
  ]);
  return row.id;
}

export async function setStockByName(db: Database, name: string, inStock: number): Promise<void> {
  await db.query('UPDATE "Product" SET "inStock" = $2 WHERE name = $1', [name, inStock]);
}

export async function setStockById(
  db: Database,
  productId: string,
  inStock: number,
): Promise<void> {
  await db.query('UPDATE "Product" SET "inStock" = $2 WHERE id = $1', [productId, inStock]);
}

export async function stockOf(db: Database, productId: string): Promise<number> {
  const row = await requireRow<{ inStock: number }>(
    db,
    'SELECT "inStock" FROM "Product" WHERE id = $1',
    [productId],
  );
  return row.inStock;
}

export async function customerCounters(
  db: Database,
  email: string,
): Promise<{ completedOrdersCount: number; abandonedOrdersCount: number }> {
  return requireRow(
    db,
    `SELECT "completedOrdersCount", "abandonedOrdersCount" FROM "Customer" WHERE email = $1`,
    [email],
  );
}

export type OrderRow = {
  id: string;
  customerId: string;
  couponId: string | null;
  orderStatus: string;
  paymentStatus: string;
  expiresAt: Date;
};

export function orderRow(db: Database, orderId: string): Promise<OrderRow> {
  return requireRow<OrderRow>(
    db,
    `SELECT id, "customerId", "couponId", "orderStatus", "paymentStatus", "expiresAt"
       FROM "Order" WHERE id = $1`,
    [orderId],
  );
}

export async function setExpiresAt(db: Database, orderId: string, expiresAt: Date): Promise<void> {
  await db.query(`UPDATE "Order" SET "expiresAt" = $2 WHERE id = $1`, [orderId, expiresAt]);
}

export async function couponUsedAt(
  db: Database,
  email: string,
  code: string,
): Promise<Date | null> {
  const row = await requireRow<{ usedAt: Date | null }>(
    db,
    `SELECT dc."usedAt"
       FROM "DiscountCoupon" dc
       JOIN "Customer" c ON c.id = dc."customerId"
      WHERE c.email = $1 AND dc.code = $2`,
    [email, code],
  );
  return row.usedAt;
}

export type OutboxRow = {
  id: string;
  orderId: string;
  toAddress: string;
  subject: string;
  bodyText: string;
  status: string;
  attempts: number;
  nextAttemptAt: Date;
  lastError: string | null;
};

export function outboxRow(db: Database, orderId: string): Promise<OutboxRow> {
  return requireRow<OutboxRow>(
    db,
    `SELECT id, "orderId", "toAddress", subject, "bodyText", status, attempts, "nextAttemptAt", "lastError"
       FROM "EmailOutbox" WHERE "orderId" = $1`,
    [orderId],
  );
}

export async function setOutboxNextAttempt(db: Database, orderId: string, at: Date): Promise<void> {
  await db.query(`UPDATE "EmailOutbox" SET "nextAttemptAt" = $2 WHERE "orderId" = $1`, [
    orderId,
    at,
  ]);
}
