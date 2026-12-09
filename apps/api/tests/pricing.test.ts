import { describe, expect, it } from 'vitest';
import { lineNet, percentOf, priceOrder } from '../src/domain/pricing';

// Business rules A-08 / D-15: integers in minor units; round half-up after every percentage.
// A-04: GB 20%, IE 23%. A-07: category coupon only matching lines; null category = all.

describe('lineNet', () => {
  it('multiplies unit price by quantity as an integer', () => {
    expect(lineNet(89900, 2)).toBe(179800);
  });

  it('returns the unit price when the quantity is 1', () => {
    expect(lineNet(12900, 1)).toBe(12900);
  });
});

describe('percentOf (half-up to an integer minor unit)', () => {
  it('returns an exact result when the percentage divides evenly', () => {
    // 10% of £24.00
    expect(percentOf(2400, 10)).toBe(240);
  });

  it('rounds a half minor unit away from zero (half up)', () => {
    // 10% of 25 minor units = 2.5 → 3
    expect(percentOf(25, 10)).toBe(3);
  });

  it('rounds a VAT-like rate the same way (23% IE)', () => {
    // 23% of €219.00 = 5037 exactly
    expect(percentOf(21900, 23)).toBe(5037);
  });

  it('rounds a UK VAT rate the same way (20% GB)', () => {
    expect(percentOf(10000, 20)).toBe(2000);
  });
});

describe('priceOrder', () => {
  it('applies GB VAT 20% with no coupon', () => {
    const result = priceOrder({
      deliveryCountry: 'GB',
      lines: [
        { unitPriceMinor: 89900, quantity: 1, category: 'furniture' },
        { unitPriceMinor: 12900, quantity: 1, category: 'electronics' },
      ],
    });
    expect(result.vatRatePercent).toBe(20);
    expect(result.lines[0]).toMatchObject({
      lineNetMinor: 89900,
      discountMinor: 0,
      netAfterDiscountMinor: 89900,
      vatMinor: 17980,
    });
    expect(result.lines[1]).toMatchObject({
      lineNetMinor: 12900,
      discountMinor: 0,
      vatMinor: 2580,
    });
    expect(result.subtotalNetMinor).toBe(102800);
    expect(result.discountTotalMinor).toBe(0);
    expect(result.vatTotalMinor).toBe(20560);
    expect(result.totalPayableMinor).toBe(123360);
  });

  it('applies IE VAT 23% and a furniture-only coupon', () => {
    const result = priceOrder({
      deliveryCountry: 'IE',
      coupon: { discountPercentage: 20, category: 'furniture' },
      lines: [
        { unitPriceMinor: 89900, quantity: 1, category: 'furniture' },
        { unitPriceMinor: 12900, quantity: 1, category: 'electronics' },
      ],
    });
    expect(result.vatRatePercent).toBe(23);
    expect(result.lines[0]).toMatchObject({
      lineNetMinor: 89900,
      discountMinor: 17980,
      netAfterDiscountMinor: 71920,
      vatMinor: 16542,
    });
    expect(result.lines[1]).toMatchObject({
      discountMinor: 0,
      netAfterDiscountMinor: 12900,
      vatMinor: 2967,
    });
    expect(result.discountTotalMinor).toBe(17980);
    expect(result.vatTotalMinor).toBe(19509);
    expect(result.totalPayableMinor).toBe(104329);
  });

  it('applies a null-category coupon to every line', () => {
    const result = priceOrder({
      deliveryCountry: 'GB',
      coupon: { discountPercentage: 10, category: null },
      lines: [{ unitPriceMinor: 2400, quantity: 1, category: null }],
    });
    expect(result.lines[0]).toMatchObject({
      lineNetMinor: 2400,
      discountMinor: 240,
      netAfterDiscountMinor: 2160,
      vatMinor: 432,
    });
    expect(result.totalPayableMinor).toBe(2592);
  });

  it('does not discount a line whose category does not match the coupon', () => {
    const result = priceOrder({
      deliveryCountry: 'GB',
      coupon: { discountPercentage: 15, category: 'electronics' },
      lines: [{ unitPriceMinor: 49900, quantity: 1, category: 'furniture' }],
    });
    expect(result.lines[0]?.discountMinor).toBe(0);
    expect(result.discountTotalMinor).toBe(0);
  });
});
