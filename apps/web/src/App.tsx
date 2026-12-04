import { useState } from 'react';
import type { Currency } from './api';
import { Catalogue } from './Catalogue';

export function App() {
  // EUR by default (A-02). The currency shown is indicative until the customer is identified.
  const [currency, setCurrency] = useState<Currency>('EUR');

  return (
    <div className="mx-auto max-w-5xl p-4">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Products</h1>
        <label className="flex items-center gap-2 text-sm">
          Currency
          <select
            className="rounded border border-gray-300 px-2 py-1"
            value={currency}
            onChange={(event) => setCurrency(event.target.value as Currency)}
          >
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </label>
      </header>
      <p className="mb-4 text-sm text-gray-600">
        Prices are indicative. The final price is set in your account currency when you place the
        order.
      </p>
      <Catalogue currency={currency} />
    </div>
  );
}
