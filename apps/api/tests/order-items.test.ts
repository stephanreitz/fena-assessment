import { describe, expect, it } from 'vitest';
import { mergeOrderItems } from '../src/domain/order-items';

describe('mergeOrderItems (A-09)', () => {
  it('merges duplicate product ids by summing quantities', () => {
    const result = mergeOrderItems([
      { productId: 'a', quantity: 2 },
      { productId: 'b', quantity: 1 },
      { productId: 'a', quantity: 3 },
    ]);
    expect(result).toEqual({
      ok: true,
      lines: [
        { productId: 'a', quantity: 5 },
        { productId: 'b', quantity: 1 },
      ],
    });
  });

  it('rejects when the merged quantity exceeds 99', () => {
    expect(
      mergeOrderItems([
        { productId: 'a', quantity: 50 },
        { productId: 'a', quantity: 50 },
      ]),
    ).toEqual({ ok: false, code: 'QUANTITY_EXCEEDED' });
  });

  it('rejects more than 50 distinct products', () => {
    const items = Array.from({ length: 51 }, (_, index) => ({
      productId: `p${index}`,
      quantity: 1,
    }));
    expect(mergeOrderItems(items)).toEqual({ ok: false, code: 'TOO_MANY_LINES' });
  });
});
