import { describe, expect, it } from 'vitest';
import { lineNet, percentOf } from '../src/pricing';

// Business rules A-08 / D-15: integers in minor units; round half-up after every percentage.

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
