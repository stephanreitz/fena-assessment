export type OrderStatus = 'open' | 'completed' | 'cancelled';
export type PaymentStatus = 'pending' | 'failed' | 'paid' | 'expired' | 'refunded';

export type OrderState = {
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
};

/** An unpaid order expires this many minutes after it was created. */
export const PAYMENT_WINDOW_MINUTES = 10;

export type TransitionOk = OrderState & { ok: true };
export type TransitionErr = { ok: false; code: string };
export type TransitionResult = TransitionOk | TransitionErr;

export type ClockWindow = {
  now: Date;
  expiresAt: Date;
};

/** Open and not paid yet: payment can be attempted, or the order can expire. */
export function isPayable(state: OrderState): boolean {
  return (
    state.orderStatus === 'open' &&
    (state.paymentStatus === 'pending' || state.paymentStatus === 'failed')
  );
}

/** Paid and not refunded yet: a full refund can be requested. */
export function isRefundable(state: OrderState): boolean {
  return state.orderStatus === 'completed' && state.paymentStatus === 'paid';
}

function isPastExpiry(clock?: ClockWindow): boolean {
  return !!clock && clock.now.getTime() >= clock.expiresAt.getTime();
}

/** Simulate successful payment. */
export function applyPaySuccess(state: OrderState, clock?: ClockWindow): TransitionResult {
  if (isPastExpiry(clock)) return { ok: false, code: 'ORDER_EXPIRED' };
  if (!isPayable(state)) return { ok: false, code: 'ORDER_NOT_PAYABLE' };
  return { ok: true, orderStatus: 'completed', paymentStatus: 'paid' };
}

/** Simulate failed payment; order stays open for retry until expiry. */
export function applyPayFailure(state: OrderState, clock?: ClockWindow): TransitionResult {
  if (isPastExpiry(clock)) return { ok: false, code: 'ORDER_EXPIRED' };
  if (!isPayable(state)) return { ok: false, code: 'ORDER_NOT_PAYABLE' };
  return { ok: true, orderStatus: 'open', paymentStatus: 'failed' };
}

/** Expire an unpaid order past expiresAt. */
export function applyExpire(state: OrderState, clock: ClockWindow): TransitionResult {
  if (!isPayable(state)) return { ok: false, code: 'ORDER_NOT_EXPIREABLE' };
  if (clock.now.getTime() < clock.expiresAt.getTime()) {
    return { ok: false, code: 'ORDER_NOT_EXPIRED' };
  }
  return { ok: true, orderStatus: 'cancelled', paymentStatus: 'expired' };
}

/** Full refund of a paid order; a refund happens at most once. */
export function applyRefund(state: OrderState): TransitionResult {
  if (state.paymentStatus === 'refunded') return { ok: false, code: 'ORDER_ALREADY_REFUNDED' };
  if (!isRefundable(state)) return { ok: false, code: 'ORDER_NOT_REFUNDABLE' };
  return { ok: true, orderStatus: 'cancelled', paymentStatus: 'refunded' };
}
