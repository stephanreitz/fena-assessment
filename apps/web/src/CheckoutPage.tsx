import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  createOrder,
  fetchProducts,
  identifyCustomer,
  previewOrder,
  type Currency,
  type CustomerIdentity,
  type OrderPreview,
  type StockShortageItem,
} from './api';
import type { CartItem } from './cart';
import { formatMoney } from './format';

function stockShortagesFromError(error: unknown): StockShortageItem[] {
  const details = (error as { details?: { items?: StockShortageItem[] } } | null)?.details;
  return Array.isArray(details?.items) ? details.items : [];
}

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
  const [stockShortages, setStockShortages] = useState<StockShortageItem[]>([]);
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

  // Drop a stale review if the coupon or cart changes after "Review order".
  const cartKey = items.map((item) => `${item.productId}:${item.quantity}`).join('|');
  useEffect(() => {
    setPreview(null);
    setPreviewError(null);
    setStockShortages([]);
  }, [couponCode, cartKey]);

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
      setStockShortages([]);
      setPreview(data);
    },
    onError: (error: Error) => {
      setPreview(null);
      setPreviewError(error.message);
      setStockShortages(stockShortagesFromError(error));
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
            className="cursor-pointer rounded bg-primary-soft px-4 py-2 font-medium text-[#2e3440] hover:bg-white disabled:cursor-not-allowed disabled:bg-gray-400"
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
                  className="btn-cta btn-cta-sm"
                  disabled={previewMutation.isPending}
                >
                  {previewMutation.isPending ? 'Calculating…' : 'Review order'}
                </button>
              </form>
              {!preview && !previewError && !previewMutation.isPending ? (
                <p className="text-sm text-white/80">
                  Review the order to see totals before creating it. Changing the coupon or cart
                  clears the review.
                </p>
              ) : null}

              {previewError ? (
                <div role="alert" className="space-y-2 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
                  <p>{previewError}</p>
                  {stockShortages.length > 0 ? (
                    <>
                      <p>
                        Adjust quantities or remove these items in the{' '}
                        <Link className="underline" to="/cart">
                          cart
                        </Link>
                        , then review again:
                      </p>
                      <ul className="list-disc pl-5">
                        {stockShortages.map((item) => (
                          <li key={item.productId}>
                            <strong>{item.productName}</strong>: you asked for {item.requested},{' '}
                            {item.inStock === 0
                              ? 'none in stock'
                              : `only ${item.inStock} in stock`}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              ) : null}

              {preview ? (
                <div className="space-y-3 rounded border border-gray-200 p-4">
                  <h2 className="font-semibold">Review</h2>
                  <p className="text-sm text-gray-600">
                    {preview.deliveryCountry} · {preview.currency} · VAT (value-added tax){' '}
                    {preview.vatRatePercent}%
                    {preview.couponCode
                      ? ` · Coupon ${preview.couponCode} (−${preview.couponDiscountPercentage}%)`
                      : ''}
                  </p>
                  <ul className="divide-y divide-gray-100 text-sm">
                    {preview.items.map((line) => (
                      <li key={line.productId} className="flex justify-between gap-3 py-2 text-primary">
                        <span>
                          {line.productName} × {line.quantity}
                        </span>
                        <span>{formatMoney(line.lineNetMinor, preview.currency)}</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <dt>Subtotal (excluding VAT)</dt>
                      <dd>{formatMoney(preview.subtotalMinor, preview.currency)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Discount</dt>
                      <dd>−{formatMoney(preview.discountTotalMinor, preview.currency)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>VAT (value-added tax)</dt>
                      <dd>{formatMoney(preview.vatTotalMinor, preview.currency)}</dd>
                    </div>
                    <div className="flex justify-between text-base font-semibold text-primary">
                      <dt>Total payable</dt>
                      <dd>{formatMoney(preview.totalPayableMinor, preview.currency)}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    className="btn-cta"
                    disabled={createMutation.isPending}
                    onClick={() => createMutation.mutate()}
                  >
                    {createMutation.isPending ? 'Creating order…' : 'Create order'}
                  </button>
                  {createMutation.isError ? (
                    <div role="alert" className="space-y-2 text-sm text-red-700">
                      <p>{(createMutation.error as Error).message}</p>
                      {stockShortagesFromError(createMutation.error).length > 0 ? (
                        <ul className="list-disc pl-5">
                          {stockShortagesFromError(createMutation.error).map((item) => (
                            <li key={item.productId}>
                              <strong>{item.productName}</strong>: you asked for {item.requested},{' '}
                              {item.inStock === 0
                                ? 'none in stock'
                                : `only ${item.inStock} in stock`}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <p>
                        Return to the{' '}
                        <Link className="underline" to="/cart">
                          cart
                        </Link>{' '}
                        to change quantities.
                      </p>
                    </div>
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
