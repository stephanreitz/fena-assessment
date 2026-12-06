import { Link, Outlet } from 'react-router-dom';
import type { Currency } from './api';

export function Layout({
  currency,
  onCurrencyChange,
  currencyLocked,
  cartCount,
  customerEmail,
  onSignOut,
}: {
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  currencyLocked: boolean;
  cartCount: number;
  customerEmail: string | null;
  onSignOut: () => void;
}) {
  return (
    <div className="mx-auto max-w-5xl p-4">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/" className="text-2xl font-bold">
            Products
          </Link>
          <nav className="flex gap-3 text-sm">
            <Link className="underline" to="/cart">
              Cart{cartCount > 0 ? ` (${cartCount})` : ''}
            </Link>
            <Link className="underline" to="/orders">
              My orders
            </Link>
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {customerEmail ? (
            <p>
              Signed in as {customerEmail}{' '}
              <button type="button" className="underline" onClick={onSignOut}>
                Not you?
              </button>
            </p>
          ) : null}
          <label className="flex items-center gap-2">
            Currency
            <select
              className="rounded border border-gray-300 px-2 py-1 disabled:bg-gray-100"
              value={currency}
              disabled={currencyLocked}
              onChange={(event) => onCurrencyChange(event.target.value as Currency)}
            >
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </label>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
