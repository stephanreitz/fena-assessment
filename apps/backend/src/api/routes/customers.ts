import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Database } from '../../core/ports/database';
import { identifyCustomer } from '../../core/use-cases/identify-customer';
import { errorSchema, sendError } from '../http-errors';

// Identify the customer by the email stand-in for authentication.
// Returns only currency and country — no name or counters.
export const customerRoutes: FastifyPluginAsyncZod<{ db: Database }> = async (app, { db }) => {
  app.get(
    '/customer',
    {
      schema: {
        headers: z.object({
          'x-customer-email': z
            .string()
            .trim()
            .email()
            .transform((email) => email.toLowerCase()),
        }),
        response: {
          200: z.object({
            orderCurrency: z.enum(['GBP', 'EUR']),
            deliveryCountry: z.enum(['GB', 'IE']),
          }),
          400: errorSchema,
          422: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await identifyCustomer(db, request.headers['x-customer-email']);
      if (!result.ok) return sendError(reply, result.code);
      // The response schema keeps only currency and country.
      return result.customer;
    },
  );
};
