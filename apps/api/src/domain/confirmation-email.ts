import type { Currency } from './pricing';

export type ConfirmationEmailOrder = {
  id: string;
  currency: Currency;
  vatRatePercent: number;
  couponCode: string | null;
  items: {
    productName: string;
    quantity: number;
    lineNetMinor: number;
    discountMinor: number;
    vatMinor: number;
  }[];
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
};

function formatMinor(minor: number, currency: Currency): string {
  const amount = (minor / 100).toFixed(2);
  return currency === 'GBP' ? `£${amount}` : `€${amount}`;
}

/** Plain-text confirmation content from the order snapshot (A-14). */
export function buildConfirmationEmail(order: ConfirmationEmailOrder): {
  subject: string;
  bodyText: string;
} {
  const lines = order.items.map(
    (item) =>
      `- ${item.productName} x ${item.quantity}: ${formatMinor(item.lineNetMinor, order.currency)}` +
      (item.discountMinor > 0
        ? ` (discount ${formatMinor(item.discountMinor, order.currency)})`
        : ''),
  );

  const bodyText = [
    'Thank you for your order.',
    '',
    `Order ID: ${order.id}`,
    `Currency: ${order.currency}`,
    '',
    'Items:',
    ...lines,
    '',
    `Subtotal (excl. VAT): ${formatMinor(order.subtotalMinor, order.currency)}`,
    `Discount: ${formatMinor(order.discountTotalMinor, order.currency)}`,
    order.couponCode ? `Coupon: ${order.couponCode}` : null,
    `VAT (${order.vatRatePercent}%): ${formatMinor(order.vatTotalMinor, order.currency)}`,
    `Total payable: ${formatMinor(order.totalPayableMinor, order.currency)}`,
    '',
    'This is a simulated confirmation email.',
  ]
    .filter((line) => line !== null)
    .join('\n');

  return {
    subject: `Order confirmation ${order.id}`,
    bodyText,
  };
}
