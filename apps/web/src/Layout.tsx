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
    <div className="min-h-screen bg-surface text-white">
      <header className="border-b border-white/10 bg-primary text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/" className="text-2xl font-bold text-white no-underline">
              Products
            </Link>
            <nav className="flex gap-3 text-sm">
              <Link className="text-white underline" to="/cart">
                Cart{cartCount > 0 ? ` (${cartCount})` : ''}
              </Link>
              <Link className="text-white underline" to="/orders">
                My orders
              </Link>
            </nav>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-white">
            {customerEmail ? (
              <p>
                Signed in as <strong className="text-base font-bold">{customerEmail}</strong>{' '}
                <button type="button" className="underline" onClick={onSignOut}>
                  Not you?
                </button>
              </p>
            ) : null}
            <label className="flex items-center gap-2">
              Currency
              <select
                className="rounded border border-white/40 bg-white px-2 py-1.5 text-[#2e3440] disabled:cursor-not-allowed disabled:bg-white/70"
                value={currency}
                disabled={currencyLocked}
                onChange={(event) => onCurrencyChange(event.target.value as Currency)}
              >
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </label>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl p-4 text-white">
        <Outlet />
      </div>
    </div>
  );
}
