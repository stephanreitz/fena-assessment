import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchProducts, type Currency, type Product } from './api';
import { formatMoney } from './format';

function stockLabel(product: Product): string {
  if (product.inStock > 0) return `${product.inStock} in stock`;
  return product.allowSellingWhenOutOfStock ? 'Available to pre-order' : 'Out of stock';
}

function ProductCard({
  product,
  currency,
  onAdd,
}: {
  product: Product;
  currency: Currency;
  onAdd: (productId: string, quantity: number) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const unavailable = product.priceMinor === null;
  const cannotBuy =
    unavailable || (product.inStock <= 0 && !product.allowSellingWhenOutOfStock);

  return (
    <li
      className={`flex flex-col gap-2 rounded-lg border border-white/20 bg-primary p-4 text-white ${unavailable ? 'opacity-70' : ''}`}
    >
      <h2 className="text-lg font-semibold text-white">{product.name}</h2>
      <p className="text-sm text-white/90">{product.shortDescription}</p>
      {product.category && (
        <p className="text-xs uppercase tracking-wide text-white/80">{product.category}</p>
      )}
      <p className="mt-auto text-sm text-white/90">{stockLabel(product)}</p>
      {product.priceMinor === null ? (
        <p className="font-medium text-white">Not available in {currency}</p>
      ) : (
        <p className="text-lg font-semibold text-white">
          {formatMoney(product.priceMinor, currency)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-white">
          Qty
          <input
            className="qty-input w-16 rounded border border-white/40 bg-white px-2 py-1.5 text-[#2e3440] disabled:bg-white/70"
            type="number"
            min={1}
            max={99}
            value={quantity}
            disabled={cannotBuy}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (!Number.isFinite(next)) {
                setQuantity(1);
                return;
              }
              setQuantity(Math.min(99, Math.max(1, Math.trunc(next))));
            }}
          />
        </label>
        <button
          type="button"
          className="cursor-pointer rounded bg-surface px-3 py-2 text-sm font-medium text-white hover:bg-black disabled:cursor-not-allowed disabled:bg-black/40 disabled:text-white/60 disabled:hover:bg-black/40"
          disabled={cannotBuy}
          onClick={() => onAdd(product.id, quantity)}
        >
          {cannotBuy ? 'Unavailable' : 'Add to cart'}
        </button>
      </div>
    </li>
  );
}

export function Catalogue({
  currency,
  onAddToCart,
}: {
  currency: Currency;
  onAddToCart: (productId: string, quantity: number) => void;
}) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['products', currency],
    queryFn: () => fetchProducts(currency),
  });

  if (isPending) return <p>Loading products…</p>;
  if (isError) {
    return (
      <p role="alert">
        Could not load the products.{' '}
        <button className="underline" onClick={() => refetch()}>
          Try again
        </button>
      </p>
    );
  }
  if (data.length === 0) return <p>There are no products yet.</p>;

  return (
    <>
      <p className="mb-4 text-sm text-white/85">
        Prices are indicative. The final price is set in your account currency when you place the
        order.
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            currency={currency}
            onAdd={onAddToCart}
          />
        ))}
      </ul>
      <div className="mt-8 flex justify-center pb-4">
        <Link
          to="/cart"
          className="btn-cta"
        >
          Go to cart
        </Link>
      </div>
    </>
  );
}
