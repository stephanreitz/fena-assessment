import { describe, expect, it } from 'vitest';
import { buildConfirmationEmail } from '../src/domain/confirmation-email';

describe('buildConfirmationEmail (A-14)', () => {
  it('includes snapshot totals and line items in plain text', () => {
    const { subject, bodyText } = buildConfirmationEmail({
      id: '11111111-1111-1111-1111-111111111111',
      currency: 'EUR',
      vatRatePercent: 23,
      couponCode: 'WELCOME10',
      items: [
        {
          productName: 'Ceramic Mug Set',
          quantity: 1,
          lineNetMinor: 2800,
          discountMinor: 280,
          vatMinor: 580,
        },
      ],
      subtotalMinor: 2800,
      discountTotalMinor: 280,
      vatTotalMinor: 580,
      totalPayableMinor: 3100,
    });

    expect(subject).toContain('11111111-1111-1111-1111-111111111111');
    expect(bodyText).toContain('Ceramic Mug Set x 1');
    expect(bodyText).toContain('Coupon: WELCOME10');
    expect(bodyText).toContain('VAT (23%)');
    expect(bodyText).toContain('Total payable: €31.00');
  });
});
