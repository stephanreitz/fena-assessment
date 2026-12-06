import { buildConfirmationEmail } from './confirmation-email';
import type { CreatedOrder } from './create-order';
import type { Db } from './db';
import { availableActions } from './order-actions';
import { applyPayFailure, applyPaySuccess } from './order-status';

export type PayRejectionCode =
  | 'CUSTOMER_NOT_FOUND'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_NOT_PAYABLE'
  | 'ORDER_EXPIRED'
  | 'ORDER_NOT_PAYABLE_RACE';

export type PayResult =
  | { ok: true; order: CreatedOrder }
  | { ok: false; code: PayRejectionCode };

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

/** Simulate payment success or failure (D-12, A-10, A-12, A-13). */
export async function payOrder(
  db: Db,
  input: {
    email: string;
    orderId: string;
    result: 'success' | 'failure';
    now?: Date;
  },
): Promise<PayResult> {
  const now = input.now ?? new Date();

  return db.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({
      where: { email: input.email },
      select: { id: true, email: true },
    });
    if (!customer) return { ok: false as const, code: 'CUSTOMER_NOT_FOUND' as const };

    const order = await tx.order.findFirst({
      where: { id: input.orderId, customerId: customer.id },
      include: { items: true },
    });
    if (!order) return { ok: false as const, code: 'ORDER_NOT_FOUND' as const };

    const clock = { now, expiresAt: order.expiresAt };
    const state = { orderStatus: order.orderStatus, paymentStatus: order.paymentStatus };
    const transition =
      input.result === 'success' ? applyPaySuccess(state, clock) : applyPayFailure(state, clock);

    if (!transition.ok) {
      const code = transition.code === 'ORDER_EXPIRED' ? 'ORDER_EXPIRED' : 'ORDER_NOT_PAYABLE';
      return { ok: false as const, code };
    }

    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        orderStatus: 'open',
        paymentStatus: { in: ['pending', 'failed'] },
      },
      data: {
        orderStatus: transition.orderStatus,
        paymentStatus: transition.paymentStatus,
      },
    });
    if (updated.count === 0) {
      return { ok: false as const, code: 'ORDER_NOT_PAYABLE_RACE' as const };
    }

    if (input.result === 'success') {
      await tx.customer.update({
        where: { id: customer.id },
        data: { completedOrdersCount: { increment: 1 } },
      });

      // Same transaction as payment: confirmation outbox row (D-11, A-14).
      const email = buildConfirmationEmail({
        id: order.id,
        currency: order.currency,
        vatRatePercent: order.vatRatePercent,
        couponCode: order.couponCode,
        items: order.items,
        subtotalMinor: order.subtotalMinor,
        discountTotalMinor: order.discountTotalMinor,
        vatTotalMinor: order.vatTotalMinor,
        totalPayableMinor: order.totalPayableMinor,
      });
      await tx.emailOutbox.create({
        data: {
          orderId: order.id,
          toAddress: customer.email,
          subject: email.subject,
          bodyText: email.bodyText,
          status: 'pending',
          attempts: 0,
          nextAttemptAt: now,
        },
      });
    }

    return { ok: true as const, order: await loadOrder(tx, order.id) };
  });
}
