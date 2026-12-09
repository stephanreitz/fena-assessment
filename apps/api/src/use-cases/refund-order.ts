import { toCreatedOrder, type CreatedOrder } from '../domain/order-view';
import type { Database } from '../ports/database';
import { findCustomerByEmail, releaseStock } from '../persistence/catalogue';
import { findOrder, getOrder, transitionOrder } from '../persistence/orders';

export type RefundRejectionCode =
  | 'CUSTOMER_NOT_FOUND'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_NOT_REFUNDABLE'
  | 'ORDER_ALREADY_REFUNDED'
  | 'ORDER_NOT_REFUNDABLE_RACE';

export type RefundResult =
  { ok: true; order: CreatedOrder } | { ok: false; code: RefundRejectionCode };

/** Full refund of a paid order (A-16, D-13): restore stock; keep coupon and counters. */
export async function refundOrder(
  db: Database,
  input: { email: string; orderId: string },
): Promise<RefundResult> {
  return db.transaction(async (tx) => {
    const customer = await findCustomerByEmail(tx, input.email);
    if (!customer) return { ok: false as const, code: 'CUSTOMER_NOT_FOUND' as const };

    const order = await findOrder(tx, input.orderId, customer.id);
    if (!order) return { ok: false as const, code: 'ORDER_NOT_FOUND' as const };

    if (order.paymentStatus === 'refunded') {
      return { ok: false as const, code: 'ORDER_ALREADY_REFUNDED' as const };
    }
    if (order.paymentStatus !== 'paid' || order.orderStatus !== 'completed') {
      return { ok: false as const, code: 'ORDER_NOT_REFUNDABLE' as const };
    }

    const updated = await transitionOrder(
      tx,
      order.id,
      { orderStatus: 'completed', paymentStatuses: ['paid'] },
      { orderStatus: 'cancelled', paymentStatus: 'refunded' },
    );
    if (!updated) return { ok: false as const, code: 'ORDER_NOT_REFUNDABLE_RACE' as const };

    for (const item of order.items) {
      await releaseStock(tx, item.productId, item.quantity);
    }

    return { ok: true as const, order: toCreatedOrder(await getOrder(tx, order.id)) };
  });
}
