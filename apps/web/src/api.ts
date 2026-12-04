export type Currency = 'GBP' | 'EUR';

export type Product = {
  id: string;
  name: string;
  shortDescription: string;
  category: 'furniture' | 'electronics' | null;
  // null: the product has no price in the requested currency (A-05).
  priceMinor: number | null;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
};

export async function fetchProducts(currency: Currency): Promise<Product[]> {
  const response = await fetch(`/api/products?currency=${currency}`);
  if (!response.ok) throw new Error('Could not load the products.');
  const body = (await response.json()) as { products: Product[] };
  return body.products;
}
