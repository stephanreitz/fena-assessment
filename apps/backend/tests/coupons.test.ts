import { describe, expect, it } from 'vitest';
import { evaluateCoupon, normalizeCouponCode } from '../src/core/domain/coupons';

// Coupons belong to the customer (caller loads by customer); not expired; single use;
// category match or null=all; case-insensitive code; invalid → reject with code.

describe('normalizeCouponCode', () => {
  it('trims and uppercases the typed code', () => {
    expect(normalizeCouponCode('  welcome10 ')).toBe('WELCOME10');
  });
});

describe('evaluateCoupon', () => {
  const furnitureCart = ['furniture' as const, 'electronics' as const];

  it('accepts a valid general coupon', () => {
    expect(
      evaluateCoupon({
        coupon: {
          expired: false,
          usedAt: null,
          category: null,
          discountPercentage: 10,
        },
        lineCategories: furnitureCart,
      }),
    ).toEqual({ ok: true });
  });

  it('accepts a category coupon when at least one line matches', () => {
    expect(
      evaluateCoupon({
        coupon: {
          expired: false,
          usedAt: null,
          category: 'furniture',
          discountPercentage: 20,
        },
        lineCategories: furnitureCart,
      }),
    ).toEqual({ ok: true });
  });

  it('rejects when the coupon was not found for the customer', () => {
    expect(evaluateCoupon({ coupon: null, lineCategories: furnitureCart })).toEqual({
      ok: false,
      code: 'COUPON_NOT_FOUND',
    });
  });

  it('rejects an expired coupon', () => {
    expect(
      evaluateCoupon({
        coupon: {
          expired: true,
          usedAt: null,
          category: null,
          discountPercentage: 10,
        },
        lineCategories: furnitureCart,
      }),
    ).toEqual({ ok: false, code: 'COUPON_EXPIRED' });
  });

  it('rejects a coupon that was already used', () => {
    expect(
      evaluateCoupon({
        coupon: {
          expired: false,
          usedAt: new Date('2026-01-01T00:00:00Z'),
          category: null,
          discountPercentage: 10,
        },
        lineCategories: furnitureCart,
      }),
    ).toEqual({ ok: false, code: 'COUPON_ALREADY_USED' });
  });

  it('rejects a category coupon when no line matches', () => {
    expect(
      evaluateCoupon({
        coupon: {
          expired: false,
          usedAt: null,
          category: 'electronics',
          discountPercentage: 15,
        },
        lineCategories: ['furniture'],
      }),
    ).toEqual({ ok: false, code: 'COUPON_CATEGORY_MISMATCH' });
  });
});
