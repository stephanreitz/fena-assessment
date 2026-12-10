import { isPayable, isRefundable, type OrderState } from './order-status';

export type OrderAction = 'pay_success' | 'pay_failure' | 'request_refund';

/** Actions allowed in the current state; the UI only renders what the API returns. */
export function availableActions(state: OrderState): OrderAction[] {
  if (isPayable(state)) return ['pay_success', 'pay_failure'];
  if (isRefundable(state)) return ['request_refund'];
  return [];
}
