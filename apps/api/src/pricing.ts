// Pure money helpers (D-15, A-08). All amounts are integer minor units.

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
