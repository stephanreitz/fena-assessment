import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { createDb } from '../src/db';

const db = createDb();
const app = buildApp({ db });

beforeAll(() => app.ready());
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('GET /health', () => {
  it('reports ok when the database answers', async () => {
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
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

  it('returns a null price for a product that has none in that currency (A-05)', async () => {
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

  it('returns currency and country for a known email (A-02)', async () => {
    const response = await identify('Alice.GB@example.com');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      orderCurrency: 'GBP',
      deliveryCountry: 'GB',
    });
  });

  it('rejects an unknown email with CUSTOMER_NOT_FOUND (O-03)', async () => {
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

describe('POST /orders/preview', () => {
  const productIdByName = async (name: string) => {
    const product = await db.product.findFirst({ where: { name } });
    if (!product) throw new Error(`missing seed product ${name}`);
    return product.id;
  };

  const preview = async (body: unknown, email = 'alice.gb@example.com') =>
    app.inject({
      method: 'POST',
      url: '/orders/preview',
      headers: {
        'x-customer-email': email,
        'content-type': 'application/json',
      },
      payload: body,
    });

  it('returns priced lines with GB VAT and a furniture coupon (A-08, A-07)', async () => {
    const sofa = await productIdByName('Linen Sofa');
    const headphones = await productIdByName('Wireless Headphones');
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
  });

  it('rejects an expired coupon without changing totals path (A-07)', async () => {
    const mug = await productIdByName('Ceramic Mug Set');
    const response = await preview({
      items: [{ productId: mug, quantity: 1 }],
      couponCode: 'OLD15',
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ error: { code: 'COUPON_EXPIRED' } });
  });

  it('rejects insufficient stock when selling out of stock is not allowed (A-06)', async () => {
    const armchair = await productIdByName('Limited Edition Armchair');
    const response = await preview({
      items: [{ productId: armchair, quantity: 1 }],
    });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'INSUFFICIENT_STOCK' } });
  });

  it('allows preview of a zero-stock product when selling out of stock is allowed', async () => {
    const monitor = await productIdByName('Pre-order Monitor');
    const response = await preview({
      items: [{ productId: monitor, quantity: 1 }],
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().totalPayableMinor).toBe(29880);
  });
});

describe('unknown routes', () => {
  it('answer with the standard 404 error format', async () => {
    const response = await app.inject({ method: 'GET', url: '/nope' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});
