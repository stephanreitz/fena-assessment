import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  createOrder,
  fetchProducts,
  identifyCustomer,
  previewOrder,
  type Currency,
  type CustomerIdentity,
  type OrderPreview,
} from './api';
import type { CartItem } from './cart';
import { formatMoney } from './format';

function newIdempotencyKey() {
  return crypto.randomUUID();
}

export function CheckoutPage({
  browseCurrency,
  items,
  email,
  identity,
  onIdentified,
  onClearCart,
}: {
  browseCurrency: Currency;
  items: CartItem[];
  email: string | null;
  identity: (CustomerIdentity & { email: string }) | null;
  onIdentified: (email: string, identity: CustomerIdentity) => void;
  onClearCart: () => void;
}) {
  const navigate = useNavigate();
  const [emailInput, setEmailInput] = useState(email ?? '');
  const [identifyError, setIdentifyError] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [idempotencyKey] = useState(newIdempotencyKey);

  const pricingCurrency = identity?.orderCurrency ?? browseCurrency;

  const productsQuery = useQuery({
    queryKey: ['products', pricingCurrency],
    queryFn: () => fetchProducts(pricingCurrency),
    enabled: items.length > 0,
  });

  const unavailableIds = useMemo(() => {
    if (!productsQuery.data || !identity) return [];
    return items
      .filter((item) => {
        const product = productsQuery.data.find((row) => row.id === item.productId);
        return !product || product.priceMinor === null;
      })
      .map((item) => item.productId);
  }, [items, productsQuery.data, identity]);

  const showCurrencyAlert = !!identity && browseCurrency !== identity.orderCurrency;

  const identifyMutation = useMutation({
    mutationFn: async (value: string) => identifyCustomer(value),
    onSuccess: (data, value) => {
      setIdentifyError(null);
      onIdentified(value, data);
      setPreview(null);
    },
    onError: (error: Error) => {
      setIdentifyError(error.message || 'No customer found for this email');
    },
  });

  const previewMutation = useMutation({
    mutationFn: async (coupon: string | null) => {
      if (!identity) throw new Error('Identify yourself first');
      return previewOrder({
        email: identity.email,
        items,
        couponCode: coupon,
      });
    },
    onSuccess: (data) => {
      setPreviewError(null);
      setPreview(data);
    },
    onError: (error: Error) => {
      setPreview(null);
      setPreviewError(error.message);
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!identity) throw new Error('Identify yourself first');
      return createOrder({
        email: identity.email,
        items,
        couponCode: preview?.couponCode ?? null,
        idempotencyKey,
      });
    },
    onSuccess: (order) => {
      onClearCart();
      void navigate(`/orders/${order.id}`);
    },
  });

  if (items.length === 0) {
    return (
      <div>
        <h1 className="mb-4 text-xl font-bold">Checkout</h1>
        <p>Your cart is empty.</p>
        <Link className="underline" to="/">
          Browse products
        </Link>
      </div>
    );
  }

  function onSubmitEmail(event: FormEvent) {
    event.preventDefault();
    identifyMutation.mutate(emailInput.trim());
  }

  function runPreview(event: FormEvent) {
    event.preventDefault();
    const code = couponCode.trim();
    previewMutation.mutate(code === '' ? null : code);
  }

  const canReview = !!identity && unavailableIds.length === 0;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Checkout</h1>

      {!identity ? (
        <form className="max-w-md space-y-3" onSubmit={onSubmitEmail}>
          <p className="text-sm text-gray-600">
            Enter the email of your customer account to continue.
          </p>
          <label className="block text-sm">
            Email
            <input
              className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
              type="email"
              required
              value={emailInput}
              onChange={(event) => setEmailInput(event.target.value)}
            />
          </label>
          {identifyError ? (
            <p role="alert" className="text-sm text-red-700">
              {identifyError}
            </p>
          ) : null}
          <button
            type="submit"
            className="rounded bg-gray-900 px-4 py-2 text-white disabled:bg-gray-400"
            disabled={identifyMutation.isPending}
          >
            {identifyMutation.isPending ? 'Checking…' : 'Continue'}
          </button>
        </form>
      ) : (
        <>
          {showCurrencyAlert ? (
            <div role="status" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
              Your account currency is {identity.orderCurrency}. Cart prices have been recalculated.
            </div>
          ) : null}

          {unavailableIds.length > 0 ? (
            <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm">
              Some items are not available in {identity.orderCurrency}. Remove them from the{' '}
              <Link className="underline" to="/cart">
                cart
              </Link>{' '}
              before continuing.
              <ul className="mt-2 list-disc pl-5">
                {unavailableIds.map((id) => {
                  const name =
                    productsQuery.data?.find((product) => product.id === id)?.name ?? id;
                  return (
                    <li key={id}>
                      Not available in {identity.orderCurrency}: {name}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {canReview ? (
            <section className="space-y-4">
              <form className="flex flex-wrap items-end gap-2" onSubmit={runPreview}>
                <label className="text-sm">
                  Coupon code
                  <input
                    className="mt-1 block rounded border border-gray-300 px-3 py-2"
                    value={couponCode}
                    onChange={(event) => setCouponCode(event.target.value)}
                    placeholder="Optional"
                  />
                </label>
                <button
                  type="submit"
                  className="rounded bg-gray-900 px-3 py-2 text-sm text-white disabled:bg-gray-400"
                  disabled={previewMutation.isPending}
                >
                  {previewMutation.isPending ? 'Calculating…' : 'Review order'}
                </button>
              </form>

              {previewError ? (
                <p role="alert" className="text-sm text-red-700">
                  {previewError}
                </p>
              ) : null}

              {preview ? (
                <div className="space-y-3 rounded border border-gray-200 p-4">
                  <h2 className="font-semibold">Review</h2>
                  <p className="text-sm text-gray-600">
                    {preview.deliveryCountry} · {preview.currency} · VAT {preview.vatRatePercent}%
                    {preview.couponCode
                      ? ` · Coupon ${preview.couponCode} (−${preview.couponDiscountPercentage}%)`
                      : ''}
                  </p>
                  <ul className="divide-y divide-gray-100 text-sm">
                    {preview.items.map((line) => (
                      <li key={line.productId} className="flex justify-between gap-3 py-2">
                        <span>
                          {line.productName} × {line.quantity}
                        </span>
                        <span>{formatMoney(line.lineNetMinor, preview.currency)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <dt>Subtotal (excl. VAT)</dt>
                      <dd>{formatMoney(preview.subtotalMinor, preview.currency)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Discount</dt>
                      <dd>−{formatMoney(preview.discountTotalMinor, preview.currency)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>VAT</dt>
                      <dd>{formatMoney(preview.vatTotalMinor, preview.currency)}</dd>
                    </div>
                    <div className="flex justify-between text-base font-semibold">
                      <dt>Total payable</dt>
                      <dd>{formatMoney(preview.totalPayableMinor, preview.currency)}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    className="rounded bg-gray-900 px-4 py-2 text-white disabled:bg-gray-400"
                    disabled={createMutation.isPending}
                    onClick={() => createMutation.mutate()}
                  >
                    {createMutation.isPending ? 'Creating order…' : 'Create order'}
                  </button>
                  {createMutation.isError ? (
                    <p role="alert" className="text-sm text-red-700">
                      {(createMutation.error as Error).message}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
