import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchOrder, payOrder, refundOrder } from './api';
import { formatMoney } from './format';

function isPayable(status: string | undefined) {
  return status === 'pending' || status === 'failed';
}

export function OrderPage({ email }: { email: string | null }) {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  // Local clock: order poll often returns identical JSON, so React Query
  // would not re-render and the payment window text would freeze.
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['order', email, id],
    queryFn: () => fetchOrder(email!, id!),
    enabled: !!email && !!id,
    // Poll while still payable so expiry/payment show up without F5 (D-18).
    refetchInterval: (query) =>
      isPayable(query.state.data?.paymentStatus) ? 4000 : false,
  });

  useEffect(() => {
    if (!isPayable(data?.paymentStatus)) return;
    setNowMs(Date.now());
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [data?.paymentStatus]);

  const payMutation = useMutation({
    mutationFn: (result: 'success' | 'failure') => payOrder(email!, id!, result),
    onSuccess: (order) => {
      queryClient.setQueryData(['order', email, id], order);
    },
  });

  const refundMutation = useMutation({
    mutationFn: () => refundOrder(email!, id!),
    onSuccess: (order) => {
      queryClient.setQueryData(['order', email, id], order);
    },
  });

  if (!email) {
    return (
      <div>
        <h1 className="mb-4 text-xl font-bold">Order</h1>
        <p>Identify yourself to view this order.</p>
        <Link className="underline" to="/checkout">
          Go to checkout
        </Link>
      </div>
    );
  }

  if (isPending) return <p>Loading order…</p>;
  if (isError) {
    return (
      <p role="alert">
        {(error as Error).message}{' '}
        <button type="button" className="underline" onClick={() => refetch()}>
          Try again
        </button>
      </p>
    );
  }

  const expiresInMs = new Date(data.expiresAt).getTime() - nowMs;
  const minutesLeft = Math.max(0, Math.ceil(expiresInMs / 60_000));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Order</h1>
      <p className="text-sm text-gray-600">ID: {data.id}</p>
      <p>
        Order: <strong>{data.orderStatus}</strong> · Payment:{' '}
        <strong>{data.paymentStatus}</strong>
      </p>
      {isPayable(data.paymentStatus) ? (
        <p className="text-sm">Payment window: about {minutesLeft} minute(s) remaining.</p>
      ) : null}
      <ul className="divide-y divide-gray-100 border-y border-gray-200 text-sm">
        {data.items.map((line) => (
          <li key={line.productId} className="flex justify-between py-2 text-primary">
            <span>
              {line.productName} × {line.quantity}
            </span>
            <span>{formatMoney(line.lineNetMinor, data.currency)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{formatMoney(data.subtotalMinor, data.currency)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Discount</dt>
          <dd>−{formatMoney(data.discountTotalMinor, data.currency)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>VAT / value-added tax ({data.vatRatePercent}%)</dt>
          <dd>{formatMoney(data.vatTotalMinor, data.currency)}</dd>
        </div>
        <div className="flex justify-between font-semibold text-primary">
          <dt>Total payable</dt>
          <dd>{formatMoney(data.totalPayableMinor, data.currency)}</dd>
        </div>
      </dl>
      {data.availableActions.includes('pay_success') ||
      data.availableActions.includes('pay_failure') ||
      data.availableActions.includes('request_refund') ? (
        <div className="flex flex-wrap gap-2">
          {data.availableActions.includes('pay_success') ? (
            <button
              type="button"
              className="cursor-pointer rounded bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary-muted disabled:cursor-not-allowed disabled:opacity-50"
              disabled={payMutation.isPending}
              onClick={() => payMutation.mutate('success')}
            >
              Simulate successful payment
            </button>
          ) : null}
          {data.availableActions.includes('pay_failure') ? (
            <button
              type="button"
              className="rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
              disabled={payMutation.isPending}
              onClick={() => payMutation.mutate('failure')}
            >
              Simulate failed payment
            </button>
          ) : null}
          {data.availableActions.includes('request_refund') ? (
            <button
              type="button"
              className="rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-50"
              disabled={refundMutation.isPending}
              onClick={() => refundMutation.mutate()}
            >
              Request refund
            </button>
          ) : null}
        </div>
      ) : null}
      {payMutation.isError ? (
        <p role="alert" className="text-sm text-red-700">
          {(payMutation.error as Error).message}
        </p>
      ) : null}
      {refundMutation.isError ? (
        <p role="alert" className="text-sm text-red-700">
          {(refundMutation.error as Error).message}
        </p>
      ) : null}
      <Link className="inline-block underline" to="/">
        Back to products
      </Link>
    </div>
  );
}
