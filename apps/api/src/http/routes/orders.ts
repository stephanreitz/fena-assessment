import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { MAX_ORDER_LINES, MAX_QUANTITY_PER_PRODUCT } from '../../domain/order-items';
import { toCreatedOrder } from '../../domain/order-view';
import type { Database } from '../../ports/database';
import { findCustomerByEmail } from '../../persistence/catalogue';
import { findOrder } from '../../persistence/orders';
import { createOrder } from '../../use-cases/create-order';
import { DEFAULT_PAGE_SIZE, listOrders, MAX_PAGE_SIZE } from '../../use-cases/list-orders';
import { buildOrderQuote } from '../../use-cases/order-quote';
import { payOrder } from '../../use-cases/pay-order';
import { refundOrder } from '../../use-cases/refund-order';
import { errorSchema, sendError } from '../http-errors';

const orderBodySchema = z.object({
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

const orderResponseSchema = previewResponseSchema.extend({
  id: z.uuid(),
  orderStatus: z.enum(['open', 'completed', 'cancelled']),
  paymentStatus: z.enum(['pending', 'failed', 'paid', 'expired', 'refunded']),
  createdAt: z.date(),
  expiresAt: z.date(),
  availableActions: z.array(z.enum(['pay_success', 'pay_failure', 'request_refund'])),
});

const identityHeader = z.object({
  'x-customer-email': z
    .string()
    .trim()
    .email()
    .transform((email) => email.toLowerCase()),
});

export const orderRoutes: FastifyPluginAsyncZod<{ db: Database }> = async (app, { db }) => {
  // Customer order list: page + optional paymentStatus, createdAt desc.
  app.get(
    '/orders',
    {
      schema: {
        headers: identityHeader,
        querystring: z.object({
          page: z.coerce.number().int().min(1).default(1),
          pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
          paymentStatus: z.enum(['pending', 'failed', 'paid', 'expired', 'refunded']).optional(),
        }),
        response: {
          200: z.object({
            orders: z.array(
              z.object({
                id: z.uuid(),
                createdAt: z.date(),
                totalPayableMinor: z.number().int(),
                currency: z.enum(['GBP', 'EUR']),
                orderStatus: z.enum(['open', 'completed', 'cancelled']),
                paymentStatus: z.enum(['pending', 'failed', 'paid', 'expired', 'refunded']),
              }),
            ),
            page: z.number().int(),
            pageSize: z.number().int(),
            total: z.number().int(),
          }),
          400: errorSchema,
          422: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await listOrders(db, {
        email: request.headers['x-customer-email'],
        page: request.query.page,
        pageSize: request.query.pageSize,
        paymentStatus: request.query.paymentStatus,
      });

      if (!result.ok) return sendError(reply, result.code);
      return result;
    },
  );

  // Review totals before create. Never reserves stock.
  app.post(
    '/orders/preview',
    {
      schema: {
        headers: identityHeader,
        body: orderBodySchema,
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

      // The response schema keeps only the public fields of the quote.
      if (!result.ok) return sendError(reply, result.code, result.details);
      return result.quote;
    },
  );

  // Create with stock reservation, coupon consumption and Idempotency-Key.
  app.post(
    '/orders',
    {
      schema: {
        headers: identityHeader.extend({
          'idempotency-key': z.string().trim().min(1).max(128),
        }),
        body: orderBodySchema,
        response: {
          201: orderResponseSchema,
          200: orderResponseSchema,
          400: errorSchema,
          409: errorSchema,
          422: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await createOrder(db, {
        email: request.headers['x-customer-email'],
        items: request.body.items,
        couponCode: request.body.couponCode,
        idempotencyKey: request.headers['idempotency-key'],
      });

      if (!result.ok) return sendError(reply, result.code, result.details);
      return reply.status(result.reused ? 200 : 201).send(result.order);
    },
  );

  // Order page after create; scoped to the identified customer.
  app.get(
    '/orders/:id',
    {
      schema: {
        headers: identityHeader,
        params: z.object({ id: z.uuid() }),
        response: {
          200: orderResponseSchema,
          400: errorSchema,
          404: errorSchema,
          422: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const customer = await findCustomerByEmail(db, request.headers['x-customer-email']);
      if (!customer) return sendError(reply, 'CUSTOMER_NOT_FOUND');

      const order = await findOrder(db, request.params.id, customer.id);
      if (!order) return sendError(reply, 'ORDER_NOT_FOUND');

      return toCreatedOrder(order);
    },
  );

  // Simulate payment success or failure.
  app.post(
    '/orders/:id/pay',
    {
      schema: {
        headers: identityHeader,
        params: z.object({ id: z.uuid() }),
        body: z.object({ result: z.enum(['success', 'failure']) }),
        response: {
          200: orderResponseSchema,
          400: errorSchema,
          404: errorSchema,
          409: errorSchema,
          422: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await payOrder(db, {
        email: request.headers['x-customer-email'],
        orderId: request.params.id,
        result: request.body.result,
      });

      if (!result.ok) return sendError(reply, result.code);
      return result.order;
    },
  );

  // Full refund of a paid order.
  app.post(
    '/orders/:id/refund',
    {
      schema: {
        headers: identityHeader,
        params: z.object({ id: z.uuid() }),
        response: {
          200: orderResponseSchema,
          400: errorSchema,
          404: errorSchema,
          409: errorSchema,
          422: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await refundOrder(db, {
        email: request.headers['x-customer-email'],
        orderId: request.params.id,
      });

      if (!result.ok) return sendError(reply, result.code);
      return result.order;
    },
  );
};
