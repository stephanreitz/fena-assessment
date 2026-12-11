import { unitPriceIn, type Currency } from '../domain/pricing';
import type { Queryable } from '../ports/database';
import { listProducts } from '../persistence/catalogue';

/**
 * Catalogue priced in one currency. `priceMinor` is null when a product is not sold in that
 * currency: the UI shows it disabled, and order creation rejects it.
 */
export async function listCatalogue(db: Queryable, currency: Currency) {
  const products = await listProducts(db);
  return products.map((product) => ({ ...product, priceMinor: unitPriceIn(product, currency) }));
}
