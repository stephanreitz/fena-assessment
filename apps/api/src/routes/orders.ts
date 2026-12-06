import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { createOrder } from '../create-order';
import type { Db } from '../db';
import { errorBody, quoteErrorHttp } from '../http-errors';
import { DEFAULT_PAGE_SIZE, listOrders, MAX_PAGE_SIZE } from '../list-orders';
import { availableActions } from '../order-actions';
import { MAX_ORDER_LINES, MAX_QUANTITY_PER_PRODUCT } from '../order-items';
import { buildOrderQuote } from '../order-quote';
import { payOrder } from '../pay-order';
import { refundOrder } from '../refund-order';

const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().nullable(),
  }),
});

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
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  availableActions: z.array(z.enum(['pay_success', 'pay_failure', 'request_refund'])),
});

const identityHeader = z.object({
  'x-customer-email': z
    .string()
    .trim()
    .email()
    .transform((email) => email.toLowerCase()),
});

function serializeOrder(order: {
  id: string;
  orderStatus: 'open' | 'completed' | 'cancelled';
  paymentStatus: 'pending' | 'failed' | 'paid' | 'expired' | 'refunded';
  currency: 'GBP' | 'EUR';
  deliveryCountry: 'GB' | 'IE';
  vatRatePercent: number;
  couponCode: string | null;
  couponDiscountPercentage: number | null;
  items: z.infer<typeof quotedItemSchema>[];
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
  createdAt: Date;
  expiresAt: Date;
  availableActions: ('pay_success' | 'pay_failure' | 'request_refund')[];
}) {
  return {
    id: order.id,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    deliveryCountry: order.deliveryCountry,
    vatRatePercent: order.vatRatePercent,
    couponCode: order.couponCode,
    couponDiscountPercentage: order.couponDiscountPercentage,
    items: order.items,
    subtotalMinor: order.subtotalMinor,
    discountTotalMinor: order.discountTotalMinor,
    vatTotalMinor: order.vatTotalMinor,
    totalPayableMinor: order.totalPayableMinor,
    createdAt: order.createdAt.toISOString(),
    expiresAt: order.expiresAt.toISOString(),
    availableActions: order.availableActions,
  };
}

export const orderRoutes: FastifyPluginAsyncZod<{ db: Db }> = async (app, { db }) => {
  // Customer order list (A-17): page + optional paymentStatus, createdAt desc.
  app.get(
    '/orders',
    {
      schema: {
        headers: identityHeader,
        querystring: z.object({
          page: z.coerce.number().int().min(1).default(1),
          pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
          paymentStatus: z
            .enum(['pending', 'failed', 'paid', 'expired', 'refunded'])
            .optional(),
        }),
        response: {
          200: z.object({
            orders: z.array(
              z.object({
                id: z.uuid(),
                createdAt: z.string().datetime(),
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

      if (!result.ok) {
        return reply
          .status(422)
          .send(errorBody('CUSTOMER_NOT_FOUND', 'No customer found for this email'));
      }

      return {
        orders: result.orders.map((order) => ({
          id: order.id,
          createdAt: order.createdAt.toISOString(),
          totalPayableMinor: order.totalPayableMinor,
          currency: order.currency,
          orderStatus: order.orderStatus,
          paymentStatus: order.paymentStatus,
        })),
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
      };
    },
  );

  // Review totals before create (A-02, A-18). Never reserves stock (A-06).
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

      if (!result.ok) {
        const mapped = quoteErrorHttp[result.code] ?? {
          status: 422 as const,
          message: result.code,
        };
        return reply
          .status(mapped.status as 400 | 409 | 422)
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

  // Create with stock reservation, coupon consumption and Idempotency-Key (D-14).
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

      if (!result.ok) {
        const mapped = quoteErrorHttp[result.code] ?? {
          status: 422 as const,
          message: result.code,
        };
        return reply
          .status(mapped.status as 400 | 409 | 422)
          .send(errorBody(result.code, mapped.message, result.details ?? null));
      }

      const body = serializeOrder(result.order);
      return reply.status(result.reused ? 200 : 201).send(body);
    },
  );

  // Order page after create (A-02); scoped to the identified customer (A-01).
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
      const email = request.headers['x-customer-email'];
      const customer = await db.customer.findUnique({
        where: { email },
        select: { id: true },
      });
      if (!customer) {
        return reply
          .status(422)
          .send(errorBody('CUSTOMER_NOT_FOUND', 'No customer found for this email'));
      }

      const order = await db.order.findFirst({
        where: { id: request.params.id, customerId: customer.id },
        include: { items: true },
      });
      if (!order) {
        return reply.status(404).send(errorBody('ORDER_NOT_FOUND', 'Order not found'));
      }

      return serializeOrder({
        id: order.id,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        currency: order.currency,
        deliveryCountry: order.deliveryCountry,
        vatRatePercent: order.vatRatePercent,
        couponCode: order.couponCode,
        couponDiscountPercentage: order.couponDiscountPercentage,
        items: order.items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          category: item.category,
          unitPriceMinor: item.unitPriceMinor,
          quantity: item.quantity,
          lineNetMinor: item.lineNetMinor,
          discountMinor: item.discountMinor,
          lineAfterDiscountMinor: item.lineAfterDiscountMinor,
          vatMinor: item.vatMinor,
        })),
        subtotalMinor: order.subtotalMinor,
        discountTotalMinor: order.discountTotalMinor,
        vatTotalMinor: order.vatTotalMinor,
        totalPayableMinor: order.totalPayableMinor,
        createdAt: order.createdAt,
        expiresAt: order.expiresAt,
        availableActions: availableActions(order.orderStatus, order.paymentStatus),
      });
    },
  );

  // Simulate payment success or failure (D-12).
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

      if (!result.ok) {
        const mapped = quoteErrorHttp[result.code] ?? {
          status: 409 as const,
          message: result.code,
        };
        return reply
          .status(mapped.status as 404 | 409 | 422)
          .send(errorBody(result.code, mapped.message));
      }

      return serializeOrder(result.order);
    },
  );

  // Full refund of a paid order (A-16, D-13).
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

      if (!result.ok) {
        const mapped = quoteErrorHttp[result.code] ?? {
          status: 409 as const,
          message: result.code,
        };
        return reply
          .status(mapped.status as 404 | 409 | 422)
          .send(errorBody(result.code, mapped.message));
      }

      return serializeOrder(result.order);
    },
  );
};
