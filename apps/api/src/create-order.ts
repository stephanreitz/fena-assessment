import { config } from './config';
import { normalizeCouponCode } from './coupons';
import type { Db } from './db';
import {
  Prisma,
  type OrderStatus,
  type PaymentStatus,
} from './generated/prisma/client';
import { availableActions, type OrderAction } from './order-actions';
import { mergeOrderItems, type OrderItemInput } from './order-items';
import {
  buildOrderQuote,
  type OrderQuote,
  type QuoteRejectionCode,
} from './order-quote';

export type CreatedOrder = {
  id: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  currency: OrderQuote['currency'];
  deliveryCountry: OrderQuote['deliveryCountry'];
  vatRatePercent: number;
  couponCode: string | null;
  couponDiscountPercentage: number | null;
  items: {
    productId: string;
    productName: string;
    category: OrderQuote['items'][number]['category'];
    unitPriceMinor: number;
    quantity: number;
    lineNetMinor: number;
    discountMinor: number;
    lineAfterDiscountMinor: number;
    vatMinor: number;
  }[];
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
  createdAt: Date;
  expiresAt: Date;
  availableActions: OrderAction[];
};

export type CreateOrderRejectionCode = QuoteRejectionCode | 'IDEMPOTENCY_PAYLOAD_MISMATCH';

export type CreateOrderResult =
  | { ok: true; order: CreatedOrder; reused: boolean }
  | { ok: false; code: CreateOrderRejectionCode; details?: unknown };

type CreateOrderRejection = Extract<CreateOrderResult, { ok: false }>;

/**
 * Prisma interactive transactions commit on a normal return. Returning
 * `{ ok: false }` after stock/coupon writes would leak those side effects —
 * throw so the transaction rolls back, then map back to CreateOrderResult.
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

/** Same Idempotency-Key must replay the same merged items + coupon (D-14). */
function sameCreatePayload(
  order: CreatedOrder,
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

type OrderRow = {
  id: string;
  orderStatus: CreatedOrder['orderStatus'];
  paymentStatus: CreatedOrder['paymentStatus'];
  currency: OrderQuote['currency'];
  deliveryCountry: OrderQuote['deliveryCountry'];
  vatRatePercent: number;
  couponCode: string | null;
  couponDiscountPercentage: number | null;
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
  createdAt: Date;
  expiresAt: Date;
  items: CreatedOrder['items'];
};

function toCreatedOrder(order: OrderRow): CreatedOrder {
  return {
    ...order,
    availableActions: availableActions(order.orderStatus, order.paymentStatus),
  };
}

async function loadCreatedOrder(
  db: Pick<Db, 'order'>,
  orderId: string,
): Promise<CreatedOrder> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true },
  });
  return toCreatedOrder({
    ...order,
    items: order.items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      category: item.category,
      unitPriceMinor: item.unitPriceMinor,
      quantity: item.quantity,
      lineNetMinor: item.lineNetMinor,
      discountMinor: item.discountMinor,
      lineAfterDiscountMinor: item.lineAfterDiscountMinor,
      vatMinor: item.vatMinor,
    })),
  });
}

/** Create an order with atomic stock reservation and idempotency (D-14, A-06, A-07, A-10). */
export async function createOrder(
  db: Db,
  input: {
    email: string;
    items: OrderItemInput[];
    couponCode?: string | null;
    idempotencyKey: string;
    now?: Date;
  },
): Promise<CreateOrderResult> {
  const now = input.now ?? new Date();

  try {
    return await db.$transaction(async (tx) => {
      const customer = await tx.customer.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (!customer) rejectCreate({ ok: false, code: 'CUSTOMER_NOT_FOUND' });

      const existing = await tx.idempotencyRecord.findUnique({
        where: {
          customerId_key: { customerId: customer.id, key: input.idempotencyKey },
        },
      });
      if (existing) {
        const order = await loadCreatedOrder(tx, existing.orderId);
        if (!sameCreatePayload(order, input.items, input.couponCode)) {
          rejectCreate({ ok: false, code: 'IDEMPOTENCY_PAYLOAD_MISMATCH' });
        }
        return { ok: true as const, reused: true, order };
      }

      const quoted = await buildOrderQuote(tx as unknown as Db, {
        email: input.email,
        items: input.items,
        couponCode: input.couponCode,
      });
      if (!quoted.ok) rejectCreate(quoted);

      const { quote } = quoted;

      for (const line of quote.items) {
        const updated = line.allowSellingWhenOutOfStock
          ? await tx.product.updateMany({
              where: { id: line.productId },
              data: { inStock: { decrement: line.quantity } },
            })
          : await tx.product.updateMany({
              where: { id: line.productId, inStock: { gte: line.quantity } },
              data: { inStock: { decrement: line.quantity } },
            });
        if (updated.count === 0) {
          const current = await tx.product.findUnique({
            where: { id: line.productId },
            select: { inStock: true, name: true },
          });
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
        const marked = await tx.discountCoupon.updateMany({
          where: { id: quote.couponId, usedAt: null },
          data: { usedAt: now },
        });
        if (marked.count === 0) {
          rejectCreate({ ok: false, code: 'COUPON_ALREADY_USED' });
        }
      }

      const expiresAt = new Date(now.getTime() + config.orderExpiryMinutes * 60_000);
      const order = await tx.order.create({
        data: {
          customerId: quote.customerId,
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
          items: {
            create: quote.items.map((line) => ({
              productId: line.productId,
              productName: line.productName,
              category: line.category,
              unitPriceMinor: line.unitPriceMinor,
              quantity: line.quantity,
              lineNetMinor: line.lineNetMinor,
              discountMinor: line.discountMinor,
              lineAfterDiscountMinor: line.lineAfterDiscountMinor,
              vatMinor: line.vatMinor,
            })),
          },
          idempotencyRecord: {
            create: {
              customerId: quote.customerId,
              key: input.idempotencyKey,
            },
          },
        },
        include: { items: true },
      });

      return {
        ok: true as const,
        reused: false,
        order: toCreatedOrder({
          ...order,
          items: order.items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            category: item.category,
            unitPriceMinor: item.unitPriceMinor,
            quantity: item.quantity,
            lineNetMinor: item.lineNetMinor,
            discountMinor: item.discountMinor,
            lineAfterDiscountMinor: item.lineAfterDiscountMinor,
            vatMinor: item.vatMinor,
          })),
        }),
      };
    });
  } catch (error) {
    if (error instanceof CreateOrderTransactionReject) return error.result;

    // Parallel create with the same key: the loser reads the winner's order.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const customer = await db.customer.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (!customer) return { ok: false, code: 'CUSTOMER_NOT_FOUND' };
      const existing = await db.idempotencyRecord.findUnique({
        where: {
          customerId_key: { customerId: customer.id, key: input.idempotencyKey },
        },
      });
      if (existing) {
        const order = await loadCreatedOrder(db, existing.orderId);
        if (!sameCreatePayload(order, input.items, input.couponCode)) {
          return { ok: false, code: 'IDEMPOTENCY_PAYLOAD_MISMATCH' };
        }
        return { ok: true, reused: true, order };
      }
    }
    throw error;
  }
}
