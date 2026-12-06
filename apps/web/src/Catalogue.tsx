import { useQuery } from '@tanstack/react-query';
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
  onAdd: (productId: string) => void;
}) {
  const unavailable = product.priceMinor === null;
  const cannotBuy =
    unavailable || (product.inStock <= 0 && !product.allowSellingWhenOutOfStock);

  return (
    <li
      className={`flex flex-col gap-2 rounded-lg border border-gray-200 p-4 ${unavailable ? 'bg-gray-50 text-gray-500' : 'bg-white'}`}
    >
      <h2 className="text-lg font-semibold">{product.name}</h2>
      <p className="text-sm">{product.shortDescription}</p>
      {product.category && <p className="text-xs uppercase tracking-wide">{product.category}</p>}
      <p className="mt-auto text-sm">{stockLabel(product)}</p>
      {product.priceMinor === null ? (
        <p className="font-medium">Not available in {currency}</p>
      ) : (
        <p className="text-lg font-semibold">{formatMoney(product.priceMinor, currency)}</p>
      )}
      <button
        type="button"
        className="rounded bg-gray-900 px-3 py-2 text-sm text-white disabled:cursor-not-allowed disabled:bg-gray-300"
        disabled={cannotBuy}
        onClick={() => onAdd(product.id)}
      >
        {cannotBuy ? 'Unavailable' : 'Add to cart'}
      </button>
    </li>
  );
}

export function Catalogue({
  currency,
  onAddToCart,
}: {
  currency: Currency;
  onAddToCart: (productId: string) => void;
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
      <p className="mb-4 text-sm text-gray-600">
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
    </>
  );
}
