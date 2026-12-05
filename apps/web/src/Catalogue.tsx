import { useQuery } from '@tanstack/react-query';
import { fetchProducts, type Currency, type Product } from './api';
import { formatMoney } from './format';

function stockLabel(product: Product): string {
  if (product.inStock > 0) return `${product.inStock} in stock`;
  return product.allowSellingWhenOutOfStock ? 'Available to pre-order' : 'Out of stock';
}

function ProductCard({ product, currency }: { product: Product; currency: Currency }) {
  const unavailable = product.priceMinor === null;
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
    </li>
  );
}

export function Catalogue({ currency }: { currency: Currency }) {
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
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((product) => (
        <ProductCard key={product.id} product={product} currency={currency} />
      ))}
    </ul>
  );
}
