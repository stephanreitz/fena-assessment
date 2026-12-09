import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Database } from '../../ports/database';
import { listProducts } from '../../persistence/catalogue';

const currencySchema = z.enum(['GBP', 'EUR']);

// Catalogue in the currency chosen by the visitor (indicative until the customer is known, A-02).
// `priceMinor` is null when the product has no price in that currency (A-05): the UI shows it
// disabled, and order creation will reject it on the server.
export const productRoutes: FastifyPluginAsyncZod<{ db: Database }> = async (app, { db }) => {
  app.get(
    '/products',
    {
      schema: {
        querystring: z.object({ currency: currencySchema.default('EUR') }),
        response: {
          200: z.object({
            currency: currencySchema,
            products: z.array(
              z.object({
                id: z.uuid(),
                name: z.string(),
                shortDescription: z.string(),
                category: z.enum(['furniture', 'electronics']).nullable(),
                priceMinor: z.number().int().nullable(),
                inStock: z.number().int(),
                allowSellingWhenOutOfStock: z.boolean(),
              }),
            ),
          }),
        },
      },
    },
    async (request) => {
      const { currency } = request.query;
      const rows = await listProducts(db);
      return {
        currency,
        products: rows.map((product) => ({
          id: product.id,
          name: product.name,
          shortDescription: product.shortDescription,
          category: product.category,
          priceMinor: currency === 'GBP' ? product.gbpMinor : product.eurMinor,
          inStock: product.inStock,
          allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
        })),
      };
    },
  );
};
