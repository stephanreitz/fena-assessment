import type { CreatedOrder } from './create-order';
import type { Db } from './db';
import { availableActions } from './order-actions';

export type RefundRejectionCode =
  | 'CUSTOMER_NOT_FOUND'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_NOT_REFUNDABLE'
  | 'ORDER_ALREADY_REFUNDED'
  | 'ORDER_NOT_REFUNDABLE_RACE';

export type RefundResult =
  | { ok: true; order: CreatedOrder }
  | { ok: false; code: RefundRejectionCode };

async function loadOrder(db: Pick<Db, 'order'>, orderId: string): Promise<CreatedOrder> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true },
  });
  return {
    id: order.id,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    deliveryCountry: order.deliveryCountry,
    vatRatePercent: order.vatRatePercent,
    couponCode: order.couponCode,
    couponDiscountPercentage: order.couponDiscountPercentage,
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
    subtotalMinor: order.subtotalMinor,
    discountTotalMinor: order.discountTotalMinor,
    vatTotalMinor: order.vatTotalMinor,
    totalPayableMinor: order.totalPayableMinor,
    createdAt: order.createdAt,
    expiresAt: order.expiresAt,
    availableActions: availableActions(order.orderStatus, order.paymentStatus),
  };
}

/** Full refund of a paid order (A-16, D-13): restore stock; keep coupon and counters. */
export async function refundOrder(
  db: Db,
  input: { email: string; orderId: string },
): Promise<RefundResult> {
  return db.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (!customer) return { ok: false as const, code: 'CUSTOMER_NOT_FOUND' as const };

    const order = await tx.order.findFirst({
      where: { id: input.orderId, customerId: customer.id },
      include: { items: true },
    });
    if (!order) return { ok: false as const, code: 'ORDER_NOT_FOUND' as const };

    if (order.paymentStatus === 'refunded') {
      return { ok: false as const, code: 'ORDER_ALREADY_REFUNDED' as const };
    }
    if (order.paymentStatus !== 'paid' || order.orderStatus !== 'completed') {
      return { ok: false as const, code: 'ORDER_NOT_REFUNDABLE' as const };
    }

    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        orderStatus: 'completed',
        paymentStatus: 'paid',
      },
      data: {
        orderStatus: 'cancelled',
        paymentStatus: 'refunded',
      },
    });
    if (updated.count === 0) {
      return { ok: false as const, code: 'ORDER_NOT_REFUNDABLE_RACE' as const };
    }

    for (const item of order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { inStock: { increment: item.quantity } },
      });
    }

    return { ok: true as const, order: await loadOrder(tx, order.id) };
  });
}
