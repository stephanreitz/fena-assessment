import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchOrders, type PaymentStatus } from './api';
import { formatMoney } from './format';

const FILTERS: { value: '' | PaymentStatus; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
  { value: 'paid', label: 'Paid' },
  { value: 'expired', label: 'Expired' },
  { value: 'refunded', label: 'Refunded' },
];

export function OrdersPage({ email }: { email: string | null }) {
  const [page, setPage] = useState(1);
  const [paymentStatus, setPaymentStatus] = useState<'' | PaymentStatus>('');

  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['orders', email, page, paymentStatus],
    queryFn: () =>
      fetchOrders(email!, {
        page,
        pageSize: 10,
        paymentStatus: paymentStatus || undefined,
      }),
    enabled: !!email,
    // D-18 list: no polling; TanStack refetchOnWindowFocus + manual Refresh.
    refetchOnWindowFocus: true,
  });

  if (!email) {
    return (
      <div className="space-y-3">
        <h1 className="text-xl font-bold">My orders</h1>
        <p>
          Identify yourself at{' '}
          <Link className="underline" to="/checkout">
            checkout
          </Link>{' '}
          first.
        </p>
      </div>
    );
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">My orders</h1>
        <button
          type="button"
          className="text-sm underline"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          {isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <p className="text-sm text-gray-600">Signed in as {email}</p>

      <label className="flex flex-wrap items-center gap-2 text-sm">
        <span>Payment status</span>
        <select
          className="rounded border border-gray-300 px-2 py-1"
          value={paymentStatus}
          onChange={(event) => {
            setPaymentStatus(event.target.value as '' | PaymentStatus);
            setPage(1);
          }}
        >
          {FILTERS.map((filter) => (
            <option key={filter.label} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </select>
      </label>

      {isPending ? <p>Loading orders…</p> : null}

      {isError ? (
        <p role="alert">
          {(error as Error).message}{' '}
          <button type="button" className="underline" onClick={() => refetch()}>
            Try again
          </button>
        </p>
      ) : null}

      {data && data.orders.length === 0 ? (
        <p className="text-sm text-gray-600">No orders yet.</p>
      ) : null}

      {data && data.orders.length > 0 ? (
        <ul className="divide-y divide-gray-200 border-t border-b border-gray-200">
          {data.orders.map((order) => (
            <li key={order.id} className="py-3">
              <Link className="block space-y-1 hover:underline" to={`/orders/${order.id}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">
                    {formatMoney(order.totalPayableMinor, order.currency)}
                  </span>
                  <time className="text-sm text-gray-600" dateTime={order.createdAt}>
                    {new Date(order.createdAt).toLocaleString('en-GB')}
                  </time>
                </div>
                <p className="text-sm text-gray-600">
                  Order: {order.orderStatus} · Payment: {order.paymentStatus}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {data && data.total > data.pageSize ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <button
            type="button"
            className="underline disabled:no-underline disabled:opacity-40"
            disabled={page <= 1 || isFetching}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>
          <span>
            Page {data.page} of {totalPages} ({data.total} orders)
          </span>
          <button
            type="button"
            className="underline disabled:no-underline disabled:opacity-40"
            disabled={page >= totalPages || isFetching}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
