import type { Currency } from './api';

// Amounts are integers in minor units; they are only turned into text here (A-22).
export function formatMoney(minor: number, currency: Currency): string {
  const locale = currency === 'GBP' ? 'en-GB' : 'en-IE';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 100);
}
