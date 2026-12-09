import { buildConfirmationEmail } from '../domain/confirmation-email';
import { applyPayFailure, applyPaySuccess } from '../domain/order-status';
import { toCreatedOrder, type CreatedOrder } from '../domain/order-view';
import type { Database } from '../ports/database';
import { findCustomerByEmail, incrementCompletedOrders } from '../persistence/catalogue';
import { findOrder, getOrder, transitionOrder } from '../persistence/orders';
import { insertEmailOutbox } from '../persistence/outbox';

export type PayRejectionCode =
  | 'CUSTOMER_NOT_FOUND'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_NOT_PAYABLE'
  | 'ORDER_EXPIRED'
  | 'ORDER_NOT_PAYABLE_RACE';

export type PayResult = { ok: true; order: CreatedOrder } | { ok: false; code: PayRejectionCode };

/** Simulate payment success or failure (D-12, A-10, A-12, A-13). */
export async function payOrder(
  db: Database,
  input: {
    email: string;
    orderId: string;
    result: 'success' | 'failure';
    now?: Date;
  },
): Promise<PayResult> {
  const now = input.now ?? new Date();

  return db.transaction(async (tx) => {
    const customer = await findCustomerByEmail(tx, input.email);
    if (!customer) return { ok: false as const, code: 'CUSTOMER_NOT_FOUND' as const };

    const order = await findOrder(tx, input.orderId, customer.id);
    if (!order) return { ok: false as const, code: 'ORDER_NOT_FOUND' as const };

    const clock = { now, expiresAt: order.expiresAt };
    const state = { orderStatus: order.orderStatus, paymentStatus: order.paymentStatus };
    const transition =
      input.result === 'success' ? applyPaySuccess(state, clock) : applyPayFailure(state, clock);

    if (!transition.ok) {
      const code = transition.code === 'ORDER_EXPIRED' ? 'ORDER_EXPIRED' : 'ORDER_NOT_PAYABLE';
      return { ok: false as const, code };
    }

    const updated = await transitionOrder(
      tx,
      order.id,
      { orderStatus: 'open', paymentStatuses: ['pending', 'failed'] },
      { orderStatus: transition.orderStatus, paymentStatus: transition.paymentStatus },
    );
    if (!updated) return { ok: false as const, code: 'ORDER_NOT_PAYABLE_RACE' as const };

    if (input.result === 'success') {
      await incrementCompletedOrders(tx, customer.id);

      // Same transaction as the payment: the confirmation is queued in the outbox (D-11, A-14).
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
      await insertEmailOutbox(tx, {
        orderId: order.id,
        toAddress: customer.email,
        subject: email.subject,
        bodyText: email.bodyText,
        nextAttemptAt: now,
        now,
      });
    }

    return { ok: true as const, order: toCreatedOrder(await getOrder(tx, order.id)) };
  });
}
