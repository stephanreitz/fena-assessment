import type { OrderStatus, PaymentStatus } from './generated/prisma/client';

export type OrderAction = 'pay_success' | 'pay_failure' | 'request_refund';

/** Available actions for the current state (A-10); UI only renders what the API returns. */
export function availableActions(
  orderStatus: OrderStatus,
  paymentStatus: PaymentStatus,
): OrderAction[] {
  if (orderStatus === 'open' && (paymentStatus === 'pending' || paymentStatus === 'failed')) {
    return ['pay_success', 'pay_failure'];
  }
  if (orderStatus === 'completed' && paymentStatus === 'paid') {
    return ['request_refund'];
  }
  return [];
}
