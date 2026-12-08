import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../src/api';
import { Catalogue } from '../src/Catalogue';
import { formatMoney } from '../src/format';

const table: Product = {
  id: '1',
  name: 'Oak Dining Table',
  shortDescription: 'Solid oak table.',
  category: 'furniture',
  priceMinor: 57900,
  inStock: 10,
  allowSellingWhenOutOfStock: false,
};
const speaker: Product = { ...table, id: '2', name: 'Smart Speaker', priceMinor: null };

function renderCatalogue(response: { ok: boolean; body: unknown }) {
  // The API is the only boundary replaced in web tests.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: response.ok, json: async () => response.body })),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <Catalogue currency="EUR" onAddToCart={() => undefined} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('formatMoney', () => {
  it('formats minor units with the currency symbol', () => {
    expect(formatMoney(57900, 'EUR')).toBe('€579.00');
    expect(formatMoney(49900, 'GBP')).toBe('£499.00');
  });
});

describe('Catalogue', () => {
  it('shows the price of an available product', async () => {
    renderCatalogue({ ok: true, body: { products: [table] } });
    expect(await screen.findByText('€579.00')).toBeTruthy();
  });

  it('shows a product without a price in the currency as unavailable, with a notice (A-05)', async () => {
    renderCatalogue({ ok: true, body: { products: [speaker] } });
    expect(await screen.findByText('Not available in EUR')).toBeTruthy();
    expect(screen.queryByText(/€/)).toBeNull();
  });

  it('shows an error with a retry option when the API fails', async () => {
    renderCatalogue({ ok: false, body: {} });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
