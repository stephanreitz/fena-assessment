import { applyExpire } from '../domain/order-status';
import type { Database } from '../ports/database';
import { incrementAbandonedOrders, releaseCoupon, releaseStock } from '../persistence/catalogue';
import { findExpiredUnpaidOrderIds, findOrder, transitionOrder } from '../persistence/orders';

export type ExpirePassResult = {
  examined: number;
  expired: number;
};

/**
 * Expire one unpaid order if still pending/failed and past expiresAt (D-10, A-12, A-13).
 * Side effects only when the conditional status update wins.
 */
export async function expireOrderIfDue(
  db: Database,
  orderId: string,
  now: Date = new Date(),
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const order = await findOrder(tx, orderId);
    if (!order) return false;

    const transition = applyExpire(
      { orderStatus: order.orderStatus, paymentStatus: order.paymentStatus },
      { now, expiresAt: order.expiresAt },
    );
    if (!transition.ok) return false;

    const updated = await transitionOrder(
      tx,
      order.id,
      { orderStatus: 'open', paymentStatuses: ['pending', 'failed'] },
      { orderStatus: transition.orderStatus, paymentStatus: transition.paymentStatus },
    );
    if (!updated) return false;

    for (const item of order.items) {
      await releaseStock(tx, item.productId, item.quantity);
    }
    if (order.couponId) {
      await releaseCoupon(tx, order.couponId);
    }
    await incrementAbandonedOrders(tx, order.customerId);

    return true;
  });
}

/** Periodic scan: all unpaid orders with expiresAt <= now (D-10). */
export async function expireUnpaidOrders(
  db: Database,
  now: Date = new Date(),
): Promise<ExpirePassResult> {
  const candidates = await findExpiredUnpaidOrderIds(db, now);

  let expired = 0;
  for (const orderId of candidates) {
    if (await expireOrderIfDue(db, orderId, now)) expired += 1;
  }
  return { examined: candidates.length, expired };
}
