import type { Db } from './db';
import { applyExpire } from './order-status';

export type ExpirePassResult = {
  examined: number;
  expired: number;
};

/**
 * Expire one unpaid order if still pending/failed and past expiresAt (D-10, A-12, A-13).
 * Side effects only when the conditional status update wins (count = 1).
 */
export async function expireOrderIfDue(
  db: Db,
  orderId: string,
  now: Date = new Date(),
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) return false;

    const transition = applyExpire(
      { orderStatus: order.orderStatus, paymentStatus: order.paymentStatus },
      { now, expiresAt: order.expiresAt },
    );
    if (!transition.ok) return false;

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
    if (updated.count === 0) return false;

    for (const item of order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { inStock: { increment: item.quantity } },
      });
    }

    if (order.couponId) {
      await tx.discountCoupon.updateMany({
        where: { id: order.couponId },
        data: { usedAt: null },
      });
    }

    await tx.customer.update({
      where: { id: order.customerId },
      data: { abandonedOrdersCount: { increment: 1 } },
    });

    return true;
  });
}

/** Periodic scan: all unpaid orders with expiresAt <= now (D-10). */
export async function expireUnpaidOrders(
  db: Db,
  now: Date = new Date(),
): Promise<ExpirePassResult> {
  const candidates = await db.order.findMany({
    where: {
      paymentStatus: { in: ['pending', 'failed'] },
      expiresAt: { lte: now },
    },
    select: { id: true },
  });

  let expired = 0;
  for (const candidate of candidates) {
    if (await expireOrderIfDue(db, candidate.id, now)) expired += 1;
  }
  return { examined: candidates.length, expired };
}
