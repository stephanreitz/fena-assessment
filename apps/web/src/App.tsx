import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { Currency } from './api';
import { CartPage } from './CartPage';
import { Catalogue } from './Catalogue';
import { CheckoutPage } from './CheckoutPage';
import { Layout } from './Layout';
import { OrderPage } from './OrderPage';
import { OrdersPage } from './OrdersPage';
import { useCart } from './cart';
import { useSession } from './session';

const CURRENCY_KEY = 'fena.browseCurrency';

export function App() {
  const [currency, setCurrency] = useState<Currency>(() => {
    if (typeof localStorage === 'undefined') return 'EUR';
    const stored = localStorage.getItem(CURRENCY_KEY);
    return stored === 'GBP' || stored === 'EUR' ? stored : 'EUR';
  });
  const cart = useCart();
  const session = useSession();

  useEffect(() => {
    localStorage.setItem(CURRENCY_KEY, currency);
  }, [currency]);

  // When identified, lock the selector to the customer's currency (A-02).
  const displayCurrency = session.identity?.orderCurrency ?? currency;

  return (
    <Routes>
      <Route
        element={
          <Layout
            currency={displayCurrency}
            onCurrencyChange={setCurrency}
            currencyLocked={!!session.identity}
            cartCount={cart.count}
            customerEmail={session.email}
            onSignOut={session.clear}
          />
        }
      >
        <Route
          index
          element={
            <Catalogue
              currency={displayCurrency}
              onAddToCart={(id, quantity) => cart.add(id, quantity)}
            />
          }
        />
        <Route
          path="cart"
          element={
            <CartPage
              currency={displayCurrency}
              items={cart.items}
              onQuantity={cart.setQuantity}
              onRemove={cart.remove}
            />
          }
        />
        <Route
          path="checkout"
          element={
            <CheckoutPage
              browseCurrency={currency}
              items={cart.items}
              email={session.email}
              identity={session.identity}
              onIdentified={session.identify}
              onClearCart={cart.clear}
            />
          }
        />
        <Route path="orders" element={<OrdersPage email={session.email} />} />
        <Route path="orders/:id" element={<OrderPage email={session.email} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
