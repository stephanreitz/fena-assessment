import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Database } from '../../core/ports/database';
import { listCatalogue } from '../../core/use-cases/list-catalogue';

const currencySchema = z.enum(['GBP', 'EUR']);

// Catalogue in the currency chosen by the visitor (indicative until the customer is known).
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
      // The response schema keeps only the public fields of each product.
      return { currency, products: await listCatalogue(db, currency) };
    },
  );
};
