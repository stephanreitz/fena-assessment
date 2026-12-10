import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Database } from '../../ports/database';
import { findCustomerByEmail } from '../../persistence/catalogue';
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
      const customer = await findCustomerByEmail(db, request.headers['x-customer-email']);
      if (!customer) return sendError(reply, 'CUSTOMER_NOT_FOUND');
      // The response schema keeps only currency and country.
      return customer;
    },
  );
};
