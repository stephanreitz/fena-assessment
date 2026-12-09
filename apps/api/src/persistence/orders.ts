import type { Country, Currency } from '../domain/pricing';
import type { OrderItemView, OrderRecord } from '../domain/order-view';
import type { OrderStatus, PaymentStatus } from '../domain/order-status';
import type { Queryable } from '../ports/database';
import { maybeRow, rowsOf } from './rows';

// Orders, their items, idempotency records and the customer's order list. PostgreSQL SQL.

export type NewOrderRow = {
  customerId: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  currency: Currency;
  deliveryCountry: Country;
  vatRatePercent: number;
  couponId: string | null;
  couponCode: string | null;
  couponDiscountPercentage: number | null;
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
  createdAt: Date;
  expiresAt: Date;
};

type OrderHeaderRow = Omit<OrderRecord, 'items'>;

export type ListedOrderRow = {
  id: string;
  createdAt: Date;
  totalPayableMinor: number;
  currency: Currency;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
};

const ORDER_COLUMNS = `
  id, "customerId", "couponId", "orderStatus", "paymentStatus", currency, "deliveryCountry",
  "vatRatePercent", "couponCode", "couponDiscountPercentage", "subtotalMinor",
  "discountTotalMinor", "vatTotalMinor", "totalPayableMinor", "createdAt", "expiresAt"`;

export async function insertOrder(db: Queryable, order: NewOrderRow): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO "Order" (
       "customerId", "orderStatus", "paymentStatus", currency, "deliveryCountry",
       "vatRatePercent", "couponId", "couponCode", "couponDiscountPercentage",
       "subtotalMinor", "discountTotalMinor", "vatTotalMinor", "totalPayableMinor",
       "createdAt", "expiresAt"
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     RETURNING id`,
    [
      order.customerId,
      order.orderStatus,
      order.paymentStatus,
      order.currency,
      order.deliveryCountry,
      order.vatRatePercent,
      order.couponId,
      order.couponCode,
      order.couponDiscountPercentage,
      order.subtotalMinor,
      order.discountTotalMinor,
      order.vatTotalMinor,
      order.totalPayableMinor,
      order.createdAt,
      order.expiresAt,
    ],
  );
  return rows[0]!.id;
}

export async function insertOrderItems(
  db: Queryable,
  orderId: string,
  items: OrderItemView[],
): Promise<void> {
  for (const item of items) {
    await db.query(
      `INSERT INTO "OrderItem" (
         "orderId", "productId", "productName", category, "unitPriceMinor", quantity,
         "lineNetMinor", "discountMinor", "lineAfterDiscountMinor", "vatMinor"
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        orderId,
        item.productId,
        item.productName,
        item.category,
        item.unitPriceMinor,
        item.quantity,
        item.lineNetMinor,
        item.discountMinor,
        item.lineAfterDiscountMinor,
        item.vatMinor,
      ],
    );
  }
}

/**
 * Loads an order with its items. With `customerId`, another customer's order is not found
 * (A-01: hidden behind ORDER_NOT_FOUND).
 */
export async function findOrder(
  db: Queryable,
  orderId: string,
  customerId?: string,
): Promise<OrderRecord | null> {
  const header = await maybeRow<OrderHeaderRow>(
    db,
    `SELECT ${ORDER_COLUMNS} FROM "Order"
      WHERE id = $1 AND ($2::uuid IS NULL OR "customerId" = $2::uuid)`,
    [orderId, customerId ?? null],
  );
  if (!header) return null;

  const items = await rowsOf<OrderItemView>(
    db,
    `SELECT "productId", "productName", category, "unitPriceMinor", quantity,
            "lineNetMinor", "discountMinor", "lineAfterDiscountMinor", "vatMinor"
       FROM "OrderItem"
      WHERE "orderId" = $1`,
    [orderId],
  );
  return { ...header, items };
}

/** Like findOrder, for code paths where the order must exist (it was just written or read). */
export async function getOrder(db: Queryable, orderId: string): Promise<OrderRecord> {
  const order = await findOrder(db, orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);
  return order;
}

export async function findIdempotentOrderId(
  db: Queryable,
  customerId: string,
  key: string,
): Promise<string | null> {
  const row = await maybeRow<{ orderId: string }>(
    db,
    `SELECT "orderId" FROM "IdempotencyRecord" WHERE "customerId" = $1 AND key = $2`,
    [customerId, key],
  );
  return row?.orderId ?? null;
}

/** Throws a UniqueViolationError when the same key is already stored for the customer (D-14). */
export async function insertIdempotencyRecord(
  db: Queryable,
  customerId: string,
  key: string,
  orderId: string,
): Promise<void> {
  await db.query(
    `INSERT INTO "IdempotencyRecord" ("customerId", key, "orderId") VALUES ($1, $2, $3)`,
    [customerId, key, orderId],
  );
}

/**
 * Compare-and-set on the order status (D-14): the update applies only when the order is still in
 * the expected state. Returns false when a concurrent request already moved it.
 */
export async function transitionOrder(
  db: Queryable,
  orderId: string,
  from: { orderStatus: OrderStatus; paymentStatuses: PaymentStatus[] },
  to: { orderStatus: OrderStatus; paymentStatus: PaymentStatus },
): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE "Order"
        SET "orderStatus" = $2, "paymentStatus" = $3
      WHERE id = $1
        AND "orderStatus" = $4
        AND "paymentStatus" = ANY($5::"PaymentStatus"[])`,
    [orderId, to.orderStatus, to.paymentStatus, from.orderStatus, from.paymentStatuses],
  );
  return rowCount === 1;
}

/** Unpaid orders whose payment window has closed (D-10). */
export async function findExpiredUnpaidOrderIds(db: Queryable, now: Date): Promise<string[]> {
  const rows = await rowsOf<{ id: string }>(
    db,
    `SELECT id FROM "Order"
      WHERE "paymentStatus" IN ('pending', 'failed') AND "expiresAt" <= $1`,
    [now],
  );
  return rows.map((row) => row.id);
}

export async function countCustomerOrders(
  db: Queryable,
  customerId: string,
  paymentStatus?: PaymentStatus,
): Promise<number> {
  const row = await maybeRow<{ total: number }>(
    db,
    `SELECT COUNT(*)::int AS total FROM "Order"
      WHERE "customerId" = $1 AND ($2::"PaymentStatus" IS NULL OR "paymentStatus" = $2)`,
    [customerId, paymentStatus ?? null],
  );
  return row?.total ?? 0;
}

export function listCustomerOrderPage(
  db: Queryable,
  input: {
    customerId: string;
    paymentStatus?: PaymentStatus;
    limit: number;
    offset: number;
  },
): Promise<ListedOrderRow[]> {
  return rowsOf<ListedOrderRow>(
    db,
    `SELECT id, "createdAt", "totalPayableMinor", currency, "orderStatus", "paymentStatus"
       FROM "Order"
      WHERE "customerId" = $1 AND ($2::"PaymentStatus" IS NULL OR "paymentStatus" = $2)
      ORDER BY "createdAt" DESC, id DESC
      LIMIT $3 OFFSET $4`,
    [input.customerId, input.paymentStatus ?? null, input.limit, input.offset],
  );
}
