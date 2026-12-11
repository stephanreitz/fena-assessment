import type { Database } from '../src/core/ports/database';

// Fictional initial data following the provided structures (§6.1, §6.2).
// It deliberately contains the edge cases the business rules and tests need.

export const SEED_CUSTOMERS = [
  {
    name: 'Alice Gray',
    email: 'alice.gb@example.com',
    deliveryCountry: 'GB',
    orderCurrency: 'GBP',
    completedOrdersCount: 0,
    abandonedOrdersCount: 0,
    coupons: [
      { code: 'WELCOME10', expired: false, discountPercentage: 10, category: null },
      { code: 'SOFA20', expired: false, discountPercentage: 20, category: 'furniture' },
      { code: 'OLD15', expired: true, discountPercentage: 15, category: null },
    ],
  },
  {
    name: 'Brian Doyle',
    email: 'brian.ie@example.com',
    deliveryCountry: 'IE',
    orderCurrency: 'EUR',
    completedOrdersCount: 3,
    abandonedOrdersCount: 1,
    coupons: [
      { code: 'TECH15', expired: false, discountPercentage: 15, category: 'electronics' },
      { code: 'BLACK25', expired: true, discountPercentage: 25, category: 'electronics' },
    ],
  },
  {
    name: 'Cara Hughes',
    email: 'cara.gb@example.com',
    deliveryCountry: 'GB',
    orderCurrency: 'GBP',
    completedOrdersCount: 12,
    abandonedOrdersCount: 5,
    coupons: [],
  },
  {
    name: 'Declan Walsh',
    email: 'declan.ie@example.com',
    deliveryCountry: 'IE',
    orderCurrency: 'EUR',
    completedOrdersCount: 0,
    abandonedOrdersCount: 0,
    coupons: [{ code: 'WELCOME10', expired: false, discountPercentage: 10, category: null }],
  },
] as const;

export const SEED_PRODUCTS = [
  {
    name: 'Oak Dining Table',
    shortDescription: 'Solid oak table for six.',
    inStock: 10,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    gbpMinor: 49900,
    eurMinor: 57900,
  },
  {
    name: 'Linen Sofa',
    shortDescription: 'Three-seater sofa in natural linen.',
    inStock: 3,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    gbpMinor: 89900,
    eurMinor: 104900,
  },
  {
    name: 'Wireless Headphones',
    shortDescription: 'Over-ear, noise cancelling.',
    inStock: 25,
    allowSellingWhenOutOfStock: false,
    category: 'electronics',
    gbpMinor: 12900,
    eurMinor: 14900,
  },
  {
    // Only a GBP price: cannot be sold in EUR.
    name: 'Smart Speaker',
    shortDescription: 'Voice-controlled speaker.',
    inStock: 40,
    allowSellingWhenOutOfStock: false,
    category: 'electronics',
    gbpMinor: 7900,
    eurMinor: null,
  },
  {
    // Only a EUR price: cannot be sold in GBP.
    name: 'Desk Lamp',
    shortDescription: 'Adjustable LED desk lamp.',
    inStock: 15,
    allowSellingWhenOutOfStock: false,
    category: 'electronics',
    gbpMinor: null,
    eurMinor: 3900,
  },
  {
    // No category: no category coupon applies to it.
    name: 'Ceramic Mug Set',
    shortDescription: 'Set of four stoneware mugs.',
    inStock: 100,
    allowSellingWhenOutOfStock: false,
    category: null,
    gbpMinor: 2400,
    eurMinor: 2800,
  },
  {
    // Out of stock and not sellable.
    name: 'Limited Edition Armchair',
    shortDescription: 'Sold out designer armchair.',
    inStock: 0,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    gbpMinor: 64900,
    eurMinor: 74900,
  },
  {
    // Out of stock but sellable (pre-order).
    name: 'Pre-order Monitor',
    shortDescription: '27-inch 4K monitor, ships when restocked.',
    inStock: 0,
    allowSellingWhenOutOfStock: true,
    category: 'electronics',
    gbpMinor: 24900,
    eurMinor: 28900,
  },
  {
    // A single unit: for concurrency tests.
    name: 'Designer Floor Lamp',
    shortDescription: 'Last unit of a discontinued design.',
    inStock: 1,
    allowSellingWhenOutOfStock: false,
    category: 'furniture',
    gbpMinor: 18900,
    eurMinor: 21900,
  },
] as const;

export async function seed(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    for (const { coupons, ...customer } of SEED_CUSTOMERS) {
      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO "Customer"
           (name, email, "deliveryCountry", "orderCurrency", "completedOrdersCount", "abandonedOrdersCount")
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          customer.name,
          customer.email,
          customer.deliveryCountry,
          customer.orderCurrency,
          customer.completedOrdersCount,
          customer.abandonedOrdersCount,
        ],
      );
      const customerId = rows[0]!.id;

      for (const coupon of coupons) {
        await tx.query(
          `INSERT INTO "DiscountCoupon"
             ("customerId", code, expired, "discountPercentage", category)
           VALUES ($1, $2, $3, $4, $5)`,
          [customerId, coupon.code, coupon.expired, coupon.discountPercentage, coupon.category],
        );
      }
    }

    for (const product of SEED_PRODUCTS) {
      await tx.query(
        `INSERT INTO "Product"
           (name, "shortDescription", "inStock", "allowSellingWhenOutOfStock", category, "gbpMinor", "eurMinor")
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          product.name,
          product.shortDescription,
          product.inStock,
          product.allowSellingWhenOutOfStock,
          product.category,
          product.gbpMinor,
          product.eurMinor,
        ],
      );
    }
  });
}

// Used by `npm run dev`: loads the data only on an empty database, so it is safe to repeat.
export async function seedIfEmpty(db: Database): Promise<boolean> {
  const { rows } = await db.query<{ total: number }>(
    `SELECT ((SELECT COUNT(*) FROM "Customer") + (SELECT COUNT(*) FROM "Product"))::int AS total`,
  );
  if (rows[0]!.total > 0) return false;
  await seed(db);
  return true;
}
