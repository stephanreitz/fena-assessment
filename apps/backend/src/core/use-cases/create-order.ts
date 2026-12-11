import { normalizeCouponCode } from '../domain/coupons';
import { mergeOrderItems, type OrderItemInput } from '../domain/order-items';
import { PAYMENT_WINDOW_MINUTES } from '../domain/order-status';
import { toCreatedOrder, type CreatedOrder, type OrderRecord } from '../domain/order-view';
import { UniqueViolationError, type Database, type Queryable } from '../ports/database';
import {
  findCustomerByEmail,
  findStockLevel,
  markCouponUsed,
  reserveStock,
} from '../persistence/catalogue';
import {
  findOrderIdByIdempotencyKey,
  requireOrder,
  insertOrder,
  insertOrderItems,
} from '../persistence/orders';
import { buildOrderQuote, type QuoteRejectionCode } from './order-quote';

export type CreateOrderRejectionCode = QuoteRejectionCode | 'IDEMPOTENCY_PAYLOAD_MISMATCH';

export type CreateOrderResult =
  | { ok: true; order: CreatedOrder; reused: boolean }
  | { ok: false; code: CreateOrderRejectionCode; details?: unknown };

type CreateOrderRejection = Extract<CreateOrderResult, { ok: false }>;

/**
 * A transaction commits when its callback returns. Returning `{ ok: false }` after stock or coupon
 * writes would keep those writes, so a rejection throws instead: the transaction rolls back, and
 * the error carries the result back to this module.
 */
class CreateOrderTransactionReject extends Error {
  readonly result: CreateOrderRejection;

  constructor(result: CreateOrderRejection) {
    super(result.code);
    this.name = 'CreateOrderTransactionReject';
    this.result = result;
  }
}

function rejectCreate(result: CreateOrderRejection): never {
  throw new CreateOrderTransactionReject(result);
}

/** Same Idempotency-Key must replay the same merged items + coupon. */
function sameCreatePayload(
  order: Pick<OrderRecord, 'items' | 'couponCode'>,
  items: OrderItemInput[],
  couponCode?: string | null,
): boolean {
  const merged = mergeOrderItems(items);
  if (!merged.ok) return false;
  const expectedCoupon = couponCode?.trim() ? normalizeCouponCode(couponCode) : null;
  const orderCoupon = order.couponCode ? normalizeCouponCode(order.couponCode) : null;
  if (expectedCoupon !== orderCoupon) return false;
  if (merged.lines.length !== order.items.length) return false;
  const quantities = new Map(order.items.map((line) => [line.productId, line.quantity]));
  for (const line of merged.lines) {
    if (quantities.get(line.productId) !== line.quantity) return false;
  }
  return true;
}

async function replayOrder(
  db: Queryable,
  orderId: string,
  input: { items: OrderItemInput[]; couponCode?: string | null },
): Promise<CreateOrderResult> {
  const order = await requireOrder(db, orderId);
  if (!sameCreatePayload(order, input.items, input.couponCode)) {
    return { ok: false, code: 'IDEMPOTENCY_PAYLOAD_MISMATCH' };
  }
  return { ok: true, reused: true, order: toCreatedOrder(order) };
}

/** Create an order with atomic stock reservation and idempotency. */
export async function createOrder(
  db: Database,
  input: {
    email: string;
    items: OrderItemInput[];
    couponCode?: string | null;
    idempotencyKey: string;
    now?: Date;
    /** Overridable so the expiry demo can use a shorter window. */
    paymentWindowMinutes?: number;
  },
): Promise<CreateOrderResult> {
  const now = input.now ?? new Date();

  try {
    return await db.transaction(async (tx): Promise<CreateOrderResult> => {
      const customer = await findCustomerByEmail(tx, input.email);
      if (!customer) rejectCreate({ ok: false, code: 'CUSTOMER_NOT_FOUND' });

      const existingOrderId = await findOrderIdByIdempotencyKey(
        tx,
        customer.id,
        input.idempotencyKey,
      );
      if (existingOrderId) return replayOrder(tx, existingOrderId, input);

      const quoted = await buildOrderQuote(tx, {
        email: input.email,
        items: input.items,
        couponCode: input.couponCode,
      });
      if (!quoted.ok) rejectCreate(quoted);

      const { quote } = quoted;

      for (const line of quote.items) {
        const reserved = await reserveStock(tx, line.productId, line.quantity);
        if (!reserved) {
          const current = await findStockLevel(tx, line.productId);
          rejectCreate({
            ok: false,
            code: 'INSUFFICIENT_STOCK',
            details: {
              items: [
                {
                  productId: line.productId,
                  productName: current?.name ?? line.productName,
                  requested: line.quantity,
                  inStock: current?.inStock ?? 0,
                },
              ],
            },
          });
        }
      }

      if (quote.couponId) {
        const marked = await markCouponUsed(tx, quote.couponId, now);
        if (!marked) rejectCreate({ ok: false, code: 'COUPON_ALREADY_USED' });
      }

      const expiresAt = new Date(
        now.getTime() + (input.paymentWindowMinutes ?? PAYMENT_WINDOW_MINUTES) * 60_000,
      );
      // Unique (customerId, idempotencyKey): a concurrent twin fails here and rolls back the
      // stock and coupon writes above.
      const orderId = await insertOrder(tx, {
        customerId: quote.customerId,
        idempotencyKey: input.idempotencyKey,
        orderStatus: 'open',
        paymentStatus: 'pending',
        currency: quote.currency,
        deliveryCountry: quote.deliveryCountry,
        vatRatePercent: quote.vatRatePercent,
        couponId: quote.couponId,
        couponCode: quote.couponCode,
        couponDiscountPercentage: quote.couponDiscountPercentage,
        subtotalMinor: quote.subtotalMinor,
        discountTotalMinor: quote.discountTotalMinor,
        vatTotalMinor: quote.vatTotalMinor,
        totalPayableMinor: quote.totalPayableMinor,
        createdAt: now,
        expiresAt,
      });
      await insertOrderItems(tx, orderId, quote.items);

      return { ok: true, reused: false, order: toCreatedOrder(await requireOrder(tx, orderId)) };
    });
  } catch (error) {
    if (error instanceof CreateOrderTransactionReject) return error.result;

    // Parallel create with the same key: the loser reads the winner's order.
    if (error instanceof UniqueViolationError) {
      const customer = await findCustomerByEmail(db, input.email);
      if (!customer) return { ok: false, code: 'CUSTOMER_NOT_FOUND' };
      const existingOrderId = await findOrderIdByIdempotencyKey(
        db,
        customer.id,
        input.idempotencyKey,
      );
      if (existingOrderId) return replayOrder(db, existingOrderId, input);
    }
    throw error;
  }
}
