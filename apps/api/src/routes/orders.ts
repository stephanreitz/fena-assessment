import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Db } from '../db';
import { errorBody, quoteErrorHttp } from '../http-errors';
import { MAX_ORDER_LINES, MAX_QUANTITY_PER_PRODUCT } from '../order-items';
import { buildOrderQuote } from '../order-quote';

const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().nullable(),
  }),
});

const previewBodySchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.uuid(),
        quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_PRODUCT),
      }),
    )
    .min(1)
    .max(MAX_ORDER_LINES),
  couponCode: z.string().trim().min(1).optional().nullable(),
});

const quotedItemSchema = z.object({
  productId: z.uuid(),
  productName: z.string(),
  category: z.enum(['furniture', 'electronics']).nullable(),
  unitPriceMinor: z.number().int(),
  quantity: z.number().int(),
  lineNetMinor: z.number().int(),
  discountMinor: z.number().int(),
  lineAfterDiscountMinor: z.number().int(),
  vatMinor: z.number().int(),
});

const previewResponseSchema = z.object({
  currency: z.enum(['GBP', 'EUR']),
  deliveryCountry: z.enum(['GB', 'IE']),
  vatRatePercent: z.number().int(),
  couponCode: z.string().nullable(),
  couponDiscountPercentage: z.number().int().nullable(),
  items: z.array(quotedItemSchema),
  subtotalMinor: z.number().int(),
  discountTotalMinor: z.number().int(),
  vatTotalMinor: z.number().int(),
  totalPayableMinor: z.number().int(),
});

export const orderRoutes: FastifyPluginAsyncZod<{ db: Db }> = async (app, { db }) => {
  // Review totals before create (A-02, A-18). Never reserves stock (A-06).
  app.post(
    '/orders/preview',
    {
      schema: {
        headers: z.object({
          'x-customer-email': z
            .string()
            .trim()
            .email()
            .transform((email) => email.toLowerCase()),
        }),
        body: previewBodySchema,
        response: {
          200: previewResponseSchema,
          400: errorSchema,
          409: errorSchema,
          422: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await buildOrderQuote(db, {
        email: request.headers['x-customer-email'],
        items: request.body.items,
        couponCode: request.body.couponCode,
      });

      if (!result.ok) {
        const mapped = quoteErrorHttp[result.code] ?? {
          status: 422 as const,
          message: result.code,
        };
        return reply
          .status(mapped.status)
          .send(errorBody(result.code, mapped.message, result.details ?? null));
      }

      const { quote } = result;
      return {
        currency: quote.currency,
        deliveryCountry: quote.deliveryCountry,
        vatRatePercent: quote.vatRatePercent,
        couponCode: quote.couponCode,
        couponDiscountPercentage: quote.couponDiscountPercentage,
        items: quote.items.map(
          ({
            productId,
            productName,
            category,
            unitPriceMinor,
            quantity,
            lineNetMinor,
            discountMinor,
            lineAfterDiscountMinor,
            vatMinor,
          }) => ({
            productId,
            productName,
            category,
            unitPriceMinor,
            quantity,
            lineNetMinor,
            discountMinor,
            lineAfterDiscountMinor,
            vatMinor,
          }),
        ),
        subtotalMinor: quote.subtotalMinor,
        discountTotalMinor: quote.discountTotalMinor,
        vatTotalMinor: quote.vatTotalMinor,
        totalPayableMinor: quote.totalPayableMinor,
      };
    },
  );
};
