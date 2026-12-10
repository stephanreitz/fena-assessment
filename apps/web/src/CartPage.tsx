import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchProducts, type Currency } from './api';
import type { CartItem } from './cart';
import { formatMoney } from './format';

export function CartPage({
  currency,
  items,
  onQuantity,
  onRemove,
}: {
  currency: Currency;
  items: CartItem[];
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}) {
  const {
    data: products,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['products', currency],
    queryFn: () => fetchProducts(currency),
  });

  if (items.length === 0) {
    return (
      <div>
        <h1 className="mb-4 text-xl font-bold">Cart</h1>
        <p>Your cart is empty.</p>
        <Link className="mt-4 inline-block underline" to="/">
          Browse products
        </Link>
      </div>
    );
  }

  if (isPending) return <p>Loading cart…</p>;
  if (isError || !products) return <p role="alert">Could not load product prices.</p>;

  const byId = new Map(products.map((product) => [product.id, product]));
  let subtotal = 0;
  let missingPrice = false;

  const rows = items.map((item) => {
    const product = byId.get(item.productId);
    const line =
      product?.priceMinor === null || product?.priceMinor === undefined
        ? null
        : product.priceMinor * item.quantity;
    if (line === null) missingPrice = true;
    else subtotal += line;
    return { item, product, line };
  });

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Cart</h1>
      <ul className="divide-y divide-line border-y border-line">
        {rows.map(({ item, product, line }) => (
          <li key={item.productId} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{product?.name ?? 'Unknown product'}</p>
              {line === null ? (
                <p className="text-sm text-danger">Not available in {currency}</p>
              ) : (
                <p className="text-sm">{formatMoney(line, currency)}</p>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm">
              Qty
              <input
                className="qty-input w-20 rounded border border-line-strong px-2 py-1"
                type="number"
                min={1}
                max={99}
                value={item.quantity}
                onChange={(event) => onQuantity(item.productId, Number(event.target.value) || 1)}
              />
            </label>
            <button
              type="button"
              className="text-sm underline"
              onClick={() => onRemove(item.productId)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-lg font-semibold">
        Estimated subtotal (excluding VAT): {missingPrice ? '—' : formatMoney(subtotal, currency)}
      </p>
      <p className="mt-1 text-sm text-muted">
        Discount and VAT (value-added tax) are calculated at checkout after you identify yourself.
      </p>
      <Link className="btn-cta mt-6" to="/checkout">
        Checkout
      </Link>
    </div>
  );
}
