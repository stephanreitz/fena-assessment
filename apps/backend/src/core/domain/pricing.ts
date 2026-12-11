// Pure money helpers. All amounts are integer minor units.

export type Country = 'GB' | 'IE';
export type Currency = 'GBP' | 'EUR';
export type Category = 'furniture' | 'electronics' | null;

/** Standard VAT rates (%) for the delivery country. */
export const VAT_RATE_PERCENT: Record<Country, number> = {
  GB: 20,
  IE: 23,
};

/** Catalogue price in the given currency; null when the product is not sold in it. */
export function unitPriceIn(
  prices: { gbpMinor: number | null; eurMinor: number | null },
  currency: Currency,
): number | null {
  return currency === 'GBP' ? prices.gbpMinor : prices.eurMinor;
}

export type PricingLineInput = {
  unitPriceMinor: number;
  quantity: number;
  category: Category;
};

export type CouponInput = {
  discountPercentage: number;
  category: Category;
};

export type PriceOrderInput = {
  deliveryCountry: Country;
  lines: PricingLineInput[];
  coupon?: CouponInput | null;
};

export type PricedLine = {
  lineNetMinor: number;
  discountMinor: number;
  netAfterDiscountMinor: number;
  vatMinor: number;
  grossMinor: number;
};

export type PriceOrderResult = {
  vatRatePercent: number;
  lines: PricedLine[];
  subtotalNetMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
};

/** Line total excluding VAT and discount: unit price × quantity. */
export function lineNet(unitPriceMinor: number, quantity: number): number {
  return unitPriceMinor * quantity;
}

/**
 * `ratePercent` percent of `amountMinor`, rounded to the nearest integer minor
 * unit; halves round away from zero for positive amounts (half up).
 * Uses integer arithmetic only: (amount × rate + 50) / 100.
 */
export function percentOf(amountMinor: number, ratePercent: number): number {
  return Math.trunc((amountMinor * ratePercent + 50) / 100);
}

function lineMatchesCoupon(lineCategory: Category, coupon: CouponInput): boolean {
  return coupon.category === null || coupon.category === lineCategory;
}

/** Full order pricing: per-line discount then VAT, then sums. */
export function priceOrder(input: PriceOrderInput): PriceOrderResult {
  const vatRatePercent = VAT_RATE_PERCENT[input.deliveryCountry];
  const coupon = input.coupon ?? null;

  const lines: PricedLine[] = input.lines.map((line) => {
    const lineNetMinor = lineNet(line.unitPriceMinor, line.quantity);
    const discountMinor =
      coupon && lineMatchesCoupon(line.category, coupon)
        ? percentOf(lineNetMinor, coupon.discountPercentage)
        : 0;
    const netAfterDiscountMinor = lineNetMinor - discountMinor;
    const vatMinor = percentOf(netAfterDiscountMinor, vatRatePercent);
    return {
      lineNetMinor,
      discountMinor,
      netAfterDiscountMinor,
      vatMinor,
      grossMinor: netAfterDiscountMinor + vatMinor,
    };
  });

  const subtotalNetMinor = lines.reduce((sum, line) => sum + line.lineNetMinor, 0);
  const discountTotalMinor = lines.reduce((sum, line) => sum + line.discountMinor, 0);
  const vatTotalMinor = lines.reduce((sum, line) => sum + line.vatMinor, 0);
  const totalPayableMinor = lines.reduce((sum, line) => sum + line.grossMinor, 0);

  return {
    vatRatePercent,
    lines,
    subtotalNetMinor,
    discountTotalMinor,
    vatTotalMinor,
    totalPayableMinor,
  };
}
