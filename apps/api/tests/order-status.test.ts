import { describe, expect, it } from 'vitest';
import {
  applyExpire,
  applyPayFailure,
  applyPaySuccess,
  type OrderState,
} from '../src/order-status';

// A-10 / A-11 / A-12: pure status transitions for pay and expiry.

const openPending: OrderState = {
  orderStatus: 'open',
  paymentStatus: 'pending',
};

const openFailed: OrderState = {
  orderStatus: 'open',
  paymentStatus: 'failed',
};

describe('applyPaySuccess', () => {
  it('moves pending to paid and completed', () => {
    expect(applyPaySuccess(openPending)).toEqual({
      ok: true,
      orderStatus: 'completed',
      paymentStatus: 'paid',
    });
  });

  it('allows retry after failure', () => {
    expect(applyPaySuccess(openFailed)).toEqual({
      ok: true,
      orderStatus: 'completed',
      paymentStatus: 'paid',
    });
  });

  it('rejects when already paid', () => {
    expect(
      applyPaySuccess({ orderStatus: 'completed', paymentStatus: 'paid' }),
    ).toEqual({ ok: false, code: 'ORDER_NOT_PAYABLE' });
  });

  it('rejects when expired', () => {
    expect(
      applyPaySuccess({ orderStatus: 'cancelled', paymentStatus: 'expired' }),
    ).toEqual({ ok: false, code: 'ORDER_NOT_PAYABLE' });
  });
});

describe('applyPayFailure', () => {
  it('keeps the order open and sets failed', () => {
    expect(applyPayFailure(openPending)).toEqual({
      ok: true,
      orderStatus: 'open',
      paymentStatus: 'failed',
    });
  });

  it('allows another failure while already failed', () => {
    expect(applyPayFailure(openFailed)).toEqual({
      ok: true,
      orderStatus: 'open',
      paymentStatus: 'failed',
    });
  });

  it('rejects when not payable', () => {
    expect(
      applyPayFailure({ orderStatus: 'completed', paymentStatus: 'paid' }),
    ).toEqual({ ok: false, code: 'ORDER_NOT_PAYABLE' });
  });
});

describe('applyExpire', () => {
  const now = new Date('2026-12-06T12:00:00.000Z');
  const past = new Date('2026-12-06T11:50:00.000Z');
  const future = new Date('2026-12-06T12:10:00.000Z');

  it('expires a pending order past expiresAt', () => {
    expect(applyExpire(openPending, { now, expiresAt: past })).toEqual({
      ok: true,
      orderStatus: 'cancelled',
      paymentStatus: 'expired',
    });
  });

  it('expires a failed order past expiresAt', () => {
    expect(applyExpire(openFailed, { now, expiresAt: past })).toEqual({
      ok: true,
      orderStatus: 'cancelled',
      paymentStatus: 'expired',
    });
  });

  it('rejects expiry before expiresAt', () => {
    expect(applyExpire(openPending, { now, expiresAt: future })).toEqual({
      ok: false,
      code: 'ORDER_NOT_EXPIRED',
    });
  });

  it('rejects expiry when already paid', () => {
    expect(
      applyExpire(
        { orderStatus: 'completed', paymentStatus: 'paid' },
        { now, expiresAt: past },
      ),
    ).toEqual({ ok: false, code: 'ORDER_NOT_EXPIREABLE' });
  });
});

describe('pay after expiresAt (A-12 double protection)', () => {
  const now = new Date('2026-12-06T12:00:00.000Z');
  const past = new Date('2026-12-06T11:50:00.000Z');

  it('rejects pay success when the clock is past expiresAt even if still pending', () => {
    expect(applyPaySuccess(openPending, { now, expiresAt: past })).toEqual({
      ok: false,
      code: 'ORDER_EXPIRED',
    });
  });

  it('rejects pay failure when the clock is past expiresAt', () => {
    expect(applyPayFailure(openPending, { now, expiresAt: past })).toEqual({
      ok: false,
      code: 'ORDER_EXPIRED',
    });
  });
});
