import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase } from '../src/core/adapters/postgres-database';
import { buildApp } from '../src/api/app';
import { TEST_DATABASE_URL } from './test-database';
import {
  clearOrders,
  couponUsedAt,
  customerCounters,
  outboxRow,
  productIdByName,
  resetCouponUsage,
  setExpiresAt,
  setStockByName,
  stockOf,
} from './helpers';

const db = createDatabase(TEST_DATABASE_URL);
const app = buildApp({ db });

beforeAll(() => app.ready());
afterAll(async () => {
  await app.close();
  await db.close();
});

describe('GET /health', () => {
  it('reports ok when the database answers', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });
});

describe('X-Request-Id', () => {
  it('echoes a client-supplied request id', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'trace-demo-1' },
    });
    expect(response.headers['x-request-id']).toBe('trace-demo-1');
  });

  it('generates a request id when none is sent', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(typeof response.headers['x-request-id']).toBe('string');
    expect(String(response.headers['x-request-id']).length).toBeGreaterThan(0);
  });
});

describe('GET /products', () => {
  type Product = { name: string; priceMinor: number | null };
  const products = async (query = '') => {
    const response = await app.inject({ method: 'GET', url: `/products${query}` });
    return { response, body: response.json() as { currency: string; products: Product[] } };
  };
  const price = (list: Product[], name: string) => list.find((p) => p.name === name)?.priceMinor;

  it('defaults to EUR and returns every product, including out-of-stock ones', async () => {
    const { response, body } = await products();
    expect(response.statusCode).toBe(200);
    expect(body.currency).toBe('EUR');
    expect(body.products).toHaveLength(9);
    expect(price(body.products, 'Oak Dining Table')).toBe(57900);
  });

  it('prices in the requested currency', async () => {
    const { body } = await products('?currency=GBP');
    expect(body.currency).toBe('GBP');
    expect(price(body.products, 'Oak Dining Table')).toBe(49900);
  });

  it('returns a null price for a product that has none in that currency', async () => {
    const eur = await products('?currency=EUR');
    const gbp = await products('?currency=GBP');
    expect(price(eur.body.products, 'Smart Speaker')).toBeNull();
    expect(price(gbp.body.products, 'Desk Lamp')).toBeNull();
  });

  it('rejects an unsupported currency with the standard error format', async () => {
    const { response, body } = await products('?currency=USD');
    expect(response.statusCode).toBe(400);
    expect(body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});

describe('GET /customer', () => {
  const identify = (email?: string) =>
    app.inject({
      method: 'GET',
      url: '/customer',
      headers: email === undefined ? {} : { 'x-customer-email': email },
    });

  it('returns currency and country for a known email', async () => {
    const response = await identify('Alice.GB@example.com');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      orderCurrency: 'GBP',
      deliveryCountry: 'GB',
    });
  });

  it('rejects an unknown email with CUSTOMER_NOT_FOUND', async () => {
    const response = await identify('nobody@example.com');
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: { code: 'CUSTOMER_NOT_FOUND' } });
  });

  it('rejects a missing identity header with VALIDATION_ERROR', async () => {
    const response = await identify();
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});

type OrderRequestBody = {
  items: { productId: string; quantity: number }[];
  couponCode?: string | null;
};

describe('POST /orders/preview', () => {
  const preview = (body: OrderRequestBody, email = 'alice.gb@example.com') =>
    app.inject({
      method: 'POST',
      url: '/orders/preview',
      headers: {
        'x-customer-email': email,
        'content-type': 'application/json',
      },
      payload: body,
    });

  it('returns priced lines with GB VAT and a furniture coupon', async () => {
    const sofa = await productIdByName(db, 'Linen Sofa');
    const headphones = await productIdByName(db, 'Wireless Headphones');
    const response = await preview({
      items: [
        { productId: sofa, quantity: 1 },
        { productId: headphones, quantity: 1 },
      ],
      couponCode: 'sofa20',
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body).toMatchObject({
      currency: 'GBP',
      deliveryCountry: 'GB',
      vatRatePercent: 20,
      couponCode: 'SOFA20',
      couponDiscountPercentage: 20,
      subtotalMinor: 102800,
      discountTotalMinor: 17980,
      vatTotalMinor: 16964,
      totalPayableMinor: 101784,
    });
    expect(body.items).toHaveLength(2);
    // Internal fields of the quote never reach the client.
    expect(body).not.toHaveProperty('customerId');
    expect(body).not.toHaveProperty('couponId');
    expect(body.items[0]).not.toHaveProperty('inStock');
  });

  it('rejects an expired coupon without changing totals path', async () => {
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const response = await preview({
      items: [{ productId: mug, quantity: 1 }],
      couponCode: 'OLD15',
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: { code: 'COUPON_EXPIRED' } });
  });

  it('rejects insufficient stock when selling out of stock is not allowed', async () => {
    const armchair = await productIdByName(db, 'Limited Edition Armchair');
    const response = await preview({
      items: [{ productId: armchair, quantity: 1 }],
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      error: {
        code: 'INSUFFICIENT_STOCK',
        details: {
          items: [
            {
              productId: armchair,
              productName: 'Limited Edition Armchair',
              requested: 1,
              inStock: 0,
            },
          ],
        },
      },
    });
  });

  it('allows preview of a zero-stock product when selling out of stock is allowed', async () => {
    const monitor = await productIdByName(db, 'Pre-order Monitor');
    const response = await preview({
      items: [{ productId: monitor, quantity: 1 }],
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().totalPayableMinor).toBe(29880);
  });
});

describe('POST /orders', () => {
  const resetOrders = async () => {
    await clearOrders(db);
    await resetCouponUsage(db);
    await setStockByName(db, 'Ceramic Mug Set', 100);
    await setStockByName(db, 'Designer Floor Lamp', 1);
  };

  beforeAll(resetOrders);

  const create = (body: OrderRequestBody, key: string, email = 'declan.ie@example.com') =>
    app.inject({
      method: 'POST',
      url: '/orders',
      headers: {
        'x-customer-email': email,
        'idempotency-key': key,
        'content-type': 'application/json',
      },
      payload: body,
    });

  it('creates an order, reserves stock and returns available actions', async () => {
    await resetOrders();
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const stockBefore = await stockOf(db, mug);
    const response = await create({ items: [{ productId: mug, quantity: 2 }] }, 'create-mug-1');
    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body).toMatchObject({
      orderStatus: 'open',
      paymentStatus: 'pending',
      currency: 'EUR',
      deliveryCountry: 'IE',
      vatRatePercent: 23,
      availableActions: ['pay_success', 'pay_failure'],
    });
    expect(body.totalPayableMinor).toBe(6888);
    expect(body.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
    expect(body).not.toHaveProperty('customerId');
    expect(await stockOf(db, mug)).toBe(stockBefore - 2);
  });

  it('rejects an unknown customer email and creates nothing', async () => {
    await resetOrders();
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const stockBefore = await stockOf(db, mug);
    const response = await create(
      { items: [{ productId: mug, quantity: 1 }] },
      'unknown-customer',
      'nobody@example.com',
    );
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: { code: 'CUSTOMER_NOT_FOUND' } });
    expect(await stockOf(db, mug)).toBe(stockBefore);
    expect((await db.query('SELECT 1 FROM "Order"')).rowCount).toBe(0);
  });

  it('returns the same order for a repeated Idempotency-Key', async () => {
    await resetOrders();
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const payload = { items: [{ productId: mug, quantity: 1 }] };
    const first = await create(payload, 'idem-mug');
    const second = await create(payload, 'idem-mug');
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(200);
    expect(second.json().id).toBe(first.json().id);
    expect(await stockOf(db, mug)).toBe(99);
  });

  it('rejects reusing an Idempotency-Key with a different payload', async () => {
    await resetOrders();
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const first = await create({ items: [{ productId: mug, quantity: 1 }] }, 'idem-mismatch');
    expect(first.statusCode).toBe(201);
    const second = await create({ items: [{ productId: mug, quantity: 2 }] }, 'idem-mismatch');
    expect(second.statusCode).toBe(409);
    expect(second.json()).toMatchObject({ error: { code: 'IDEMPOTENCY_PAYLOAD_MISMATCH' } });
  });

  it('marks the coupon as used on create', async () => {
    await resetOrders();
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const response = await create(
      { items: [{ productId: mug, quantity: 1 }], couponCode: 'WELCOME10' },
      'coupon-once',
    );
    expect(response.statusCode).toBe(201);
    expect(response.json().couponCode).toBe('WELCOME10');
    expect(await couponUsedAt(db, 'declan.ie@example.com', 'WELCOME10')).not.toBeNull();

    const again = await create(
      { items: [{ productId: mug, quantity: 1 }], couponCode: 'WELCOME10' },
      'coupon-twice',
    );
    expect(again.statusCode).toBe(422);
    expect(again.json()).toMatchObject({ error: { code: 'COUPON_ALREADY_USED' } });
  });

  it('rejects a missing Idempotency-Key', async () => {
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const response = await app.inject({
      method: 'POST',
      url: '/orders',
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'content-type': 'application/json',
      },
      payload: { items: [{ productId: mug, quantity: 1 }] },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});

describe('GET /orders (list)', () => {
  const createOrder = async (email: string, key: string, productId: string) => {
    const response = await app.inject({
      method: 'POST',
      url: '/orders',
      headers: {
        'x-customer-email': email,
        'idempotency-key': key,
        'content-type': 'application/json',
      },
      payload: { items: [{ productId, quantity: 1 }] },
    });
    expect(response.statusCode).toBe(201);
    return response.json() as { id: string; paymentStatus: string };
  };

  it('lists the customer orders newest first with pagination', async () => {
    await clearOrders(db);
    await setStockByName(db, 'Ceramic Mug Set', 100);

    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const first = await createOrder('declan.ie@example.com', 'list-a', mug);
    const second = await createOrder('declan.ie@example.com', 'list-b', mug);
    await createOrder('alice.gb@example.com', 'list-other', mug);

    const response = await app.inject({
      method: 'GET',
      url: '/orders?page=1&pageSize=10',
      headers: { 'x-customer-email': 'declan.ie@example.com' },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      orders: { id: string; paymentStatus: string }[];
      total: number;
      page: number;
      pageSize: number;
    };
    expect(body.total).toBe(2);
    expect(body.page).toBe(1);
    expect(body.pageSize).toBe(10);
    expect(body.orders.map((o) => o.id)).toEqual([second.id, first.id]);
  });

  it('filters by paymentStatus', async () => {
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const pending = await createOrder('declan.ie@example.com', 'list-filter-pending', mug);
    const paidOrder = await createOrder('declan.ie@example.com', 'list-filter-paid', mug);
    const pay = await app.inject({
      method: 'POST',
      url: `/orders/${paidOrder.id}/pay`,
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'content-type': 'application/json',
      },
      payload: { result: 'success' },
    });
    expect(pay.statusCode).toBe(200);

    const response = await app.inject({
      method: 'GET',
      url: '/orders?paymentStatus=paid',
      headers: { 'x-customer-email': 'declan.ie@example.com' },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as { orders: { id: string }[]; total: number };
    expect(body.orders.some((o) => o.id === paidOrder.id)).toBe(true);
    expect(body.orders.some((o) => o.id === pending.id)).toBe(false);
  });
});

describe('GET /orders/:id', () => {
  it('returns the order snapshot for the owning customer', async () => {
    await clearOrders(db);
    await setStockByName(db, 'Ceramic Mug Set', 100);

    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const created = await app.inject({
      method: 'POST',
      url: '/orders',
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'idempotency-key': 'detail-1',
        'content-type': 'application/json',
      },
      payload: { items: [{ productId: mug, quantity: 1 }] },
    });
    const orderId = created.json().id as string;

    const response = await app.inject({
      method: 'GET',
      url: `/orders/${orderId}`,
      headers: { 'x-customer-email': 'declan.ie@example.com' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      id: orderId,
      orderStatus: 'open',
      paymentStatus: 'pending',
      totalPayableMinor: 3444,
      availableActions: ['pay_success', 'pay_failure'],
    });
  });

  it('hides another customer order behind ORDER_NOT_FOUND', async () => {
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const created = await app.inject({
      method: 'POST',
      url: '/orders',
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'idempotency-key': 'detail-hidden',
        'content-type': 'application/json',
      },
      payload: { items: [{ productId: mug, quantity: 1 }] },
    });
    const response = await app.inject({
      method: 'GET',
      url: `/orders/${created.json().id}`,
      headers: { 'x-customer-email': 'alice.gb@example.com' },
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'ORDER_NOT_FOUND' } });
  });
});

describe('POST /orders/:id/pay', () => {
  const createOpenOrder = async (key: string) => {
    await clearOrders(db);
    await setStockByName(db, 'Ceramic Mug Set', 100);
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const created = await app.inject({
      method: 'POST',
      url: '/orders',
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'idempotency-key': key,
        'content-type': 'application/json',
      },
      payload: { items: [{ productId: mug, quantity: 1 }] },
    });
    return created.json().id as string;
  };

  it('marks the order paid, increments completedOrdersCount, and enqueues confirmation email', async () => {
    const orderId = await createOpenOrder('pay-success');
    const before = await customerCounters(db, 'declan.ie@example.com');
    const response = await app.inject({
      method: 'POST',
      url: `/orders/${orderId}/pay`,
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'content-type': 'application/json',
      },
      payload: { result: 'success' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      orderStatus: 'completed',
      paymentStatus: 'paid',
      availableActions: ['request_refund'],
    });
    const after = await customerCounters(db, 'declan.ie@example.com');
    expect(after.completedOrdersCount).toBe(before.completedOrdersCount + 1);
    const outbox = await outboxRow(db, orderId);
    expect(outbox).toMatchObject({
      toAddress: 'declan.ie@example.com',
      status: 'pending',
      attempts: 0,
    });
    expect(outbox.bodyText).toContain('Order ID:');
    expect(outbox.subject).toContain(orderId);
  });

  it('sets failed and keeps the order open for retry', async () => {
    const orderId = await createOpenOrder('pay-fail');
    const response = await app.inject({
      method: 'POST',
      url: `/orders/${orderId}/pay`,
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'content-type': 'application/json',
      },
      payload: { result: 'failure' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      orderStatus: 'open',
      paymentStatus: 'failed',
      availableActions: ['pay_success', 'pay_failure'],
    });
  });

  it('rejects pay when expiresAt is already past', async () => {
    const orderId = await createOpenOrder('pay-expired');
    await setExpiresAt(db, orderId, new Date('2020-01-01T00:00:00.000Z'));
    const response = await app.inject({
      method: 'POST',
      url: `/orders/${orderId}/pay`,
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'content-type': 'application/json',
      },
      payload: { result: 'success' },
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'ORDER_EXPIRED' } });
  });
});

describe('POST /orders/:id/refund', () => {
  const createPaidOrder = async (key: string) => {
    await clearOrders(db);
    await resetCouponUsage(db);
    await setStockByName(db, 'Ceramic Mug Set', 100);
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const created = await app.inject({
      method: 'POST',
      url: '/orders',
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'idempotency-key': key,
        'content-type': 'application/json',
      },
      payload: {
        items: [{ productId: mug, quantity: 2 }],
        couponCode: 'WELCOME10',
      },
    });
    const orderId = created.json().id as string;
    await app.inject({
      method: 'POST',
      url: `/orders/${orderId}/pay`,
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'content-type': 'application/json',
      },
      payload: { result: 'success' },
    });
    return { orderId, mug };
  };

  it('refunds a paid order, restores stock, keeps coupon used', async () => {
    const { orderId, mug } = await createPaidOrder('refund-ok');
    const stockBefore = await stockOf(db, mug);
    const customerBefore = await customerCounters(db, 'declan.ie@example.com');

    const response = await app.inject({
      method: 'POST',
      url: `/orders/${orderId}/refund`,
      headers: { 'x-customer-email': 'declan.ie@example.com' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      orderStatus: 'cancelled',
      paymentStatus: 'refunded',
      availableActions: [],
    });

    expect(await stockOf(db, mug)).toBe(stockBefore + 2);
    expect(await couponUsedAt(db, 'declan.ie@example.com', 'WELCOME10')).not.toBeNull();

    const customerAfter = await customerCounters(db, 'declan.ie@example.com');
    expect(customerAfter.completedOrdersCount).toBe(customerBefore.completedOrdersCount);

    const again = await app.inject({
      method: 'POST',
      url: `/orders/${orderId}/refund`,
      headers: { 'x-customer-email': 'declan.ie@example.com' },
    });
    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ error: { code: 'ORDER_ALREADY_REFUNDED' } });
  });

  it('rejects refund of an unpaid order', async () => {
    await clearOrders(db);
    await setStockByName(db, 'Ceramic Mug Set', 100);
    const mug = await productIdByName(db, 'Ceramic Mug Set');
    const created = await app.inject({
      method: 'POST',
      url: '/orders',
      headers: {
        'x-customer-email': 'declan.ie@example.com',
        'idempotency-key': 'refund-unpaid',
        'content-type': 'application/json',
      },
      payload: { items: [{ productId: mug, quantity: 1 }] },
    });
    const response = await app.inject({
      method: 'POST',
      url: `/orders/${created.json().id}/refund`,
      headers: { 'x-customer-email': 'declan.ie@example.com' },
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'ORDER_NOT_REFUNDABLE' } });
  });
});

describe('unknown routes', () => {
  it('answer with the standard 404 error format', async () => {
    const response = await app.inject({ method: 'GET', url: '/nope' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});
