export type OrderStatus = 'open' | 'completed' | 'cancelled';
export type PaymentStatus = 'pending' | 'failed' | 'paid' | 'expired' | 'refunded';

export type OrderState = {
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
};

export type TransitionOk = OrderState & { ok: true };
export type TransitionErr = { ok: false; code: string };
export type TransitionResult = TransitionOk | TransitionErr;

export type ClockWindow = {
  now: Date;
  expiresAt: Date;
};

function isPayable(state: OrderState): boolean {
  return (
    state.orderStatus === 'open' &&
    (state.paymentStatus === 'pending' || state.paymentStatus === 'failed')
  );
}

function isPastExpiry(clock?: ClockWindow): boolean {
  return !!clock && clock.now.getTime() >= clock.expiresAt.getTime();
}

/** Simulate successful payment (A-10, A-12). */
export function applyPaySuccess(state: OrderState, clock?: ClockWindow): TransitionResult {
  if (isPastExpiry(clock)) return { ok: false, code: 'ORDER_EXPIRED' };
  if (!isPayable(state)) return { ok: false, code: 'ORDER_NOT_PAYABLE' };
  return { ok: true, orderStatus: 'completed', paymentStatus: 'paid' };
}

/** Simulate failed payment; order stays open for retry until expiry (A-10, A-11). */
export function applyPayFailure(state: OrderState, clock?: ClockWindow): TransitionResult {
  if (isPastExpiry(clock)) return { ok: false, code: 'ORDER_EXPIRED' };
  if (!isPayable(state)) return { ok: false, code: 'ORDER_NOT_PAYABLE' };
  return { ok: true, orderStatus: 'open', paymentStatus: 'failed' };
}

/** Expire an unpaid order past expiresAt (A-10, A-12). */
export function applyExpire(state: OrderState, clock: ClockWindow): TransitionResult {
  if (!isPayable(state)) return { ok: false, code: 'ORDER_NOT_EXPIREABLE' };
  if (clock.now.getTime() < clock.expiresAt.getTime()) {
    return { ok: false, code: 'ORDER_NOT_EXPIRED' };
  }
  return { ok: true, orderStatus: 'cancelled', paymentStatus: 'expired' };
}
