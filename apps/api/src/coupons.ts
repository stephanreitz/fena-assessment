import type { Category } from './pricing';

export type CouponRejectionCode =
  | 'COUPON_NOT_FOUND'
  | 'COUPON_EXPIRED'
  | 'COUPON_ALREADY_USED'
  | 'COUPON_CATEGORY_MISMATCH';

export type CouponForEligibility = {
  expired: boolean;
  usedAt: Date | null;
  category: Category;
  discountPercentage: number;
};

export type CouponEvaluation =
  | { ok: true }
  | { ok: false; code: CouponRejectionCode };

/** Typed codes are compared case-insensitively after trim (A-07). */
export function normalizeCouponCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Eligibility only (A-07). The caller loads the coupon for the customer
 * (or passes null when none matches the normalized code).
 */
export function evaluateCoupon(input: {
  coupon: CouponForEligibility | null;
  lineCategories: Category[];
}): CouponEvaluation {
  const { coupon, lineCategories } = input;
  if (!coupon) return { ok: false, code: 'COUPON_NOT_FOUND' };
  if (coupon.expired) return { ok: false, code: 'COUPON_EXPIRED' };
  if (coupon.usedAt) return { ok: false, code: 'COUPON_ALREADY_USED' };
  if (
    coupon.category !== null &&
    !lineCategories.some((category) => category === coupon.category)
  ) {
    return { ok: false, code: 'COUPON_CATEGORY_MISMATCH' };
  }
  return { ok: true };
}
