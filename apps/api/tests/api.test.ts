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

describe('unknown routes', () => {
  it('answer with the standard 404 error format', async () => {
    const response = await app.inject({ method: 'GET', url: '/nope' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });
});
