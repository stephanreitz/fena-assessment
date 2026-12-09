import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Database } from '../../ports/database';
import { findCustomerByEmail } from '../../persistence/catalogue';
import { errorBody } from '../http-errors';

const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().nullable(),
  }),
});

// Identify the customer by the email stand-in for authentication (A-01, A-02, D-16).
// Returns only currency and country — no name or counters (A-02 limitation).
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
      const email = request.headers['x-customer-email'];
      const customer = await findCustomerByEmail(db, email);
      if (!customer) {
        return reply
          .status(422)
          .send(errorBody('CUSTOMER_NOT_FOUND', 'No customer found for this email'));
      }
      return {
        orderCurrency: customer.orderCurrency,
        deliveryCountry: customer.deliveryCountry,
      };
    },
  );
};
