import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchOrder } from './api';
import { formatMoney } from './format';

export function OrderPage({ email }: { email: string | null }) {
  const { id } = useParams<{ id: string }>();

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['order', email, id],
    queryFn: () => fetchOrder(email!, id!),
    enabled: !!email && !!id,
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

  const expiresInMs = new Date(data.expiresAt).getTime() - Date.now();
  const minutesLeft = Math.max(0, Math.ceil(expiresInMs / 60_000));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Order</h1>
      <p className="text-sm text-gray-600">ID: {data.id}</p>
      <p>
        Order: <strong>{data.orderStatus}</strong> · Payment:{' '}
        <strong>{data.paymentStatus}</strong>
      </p>
      {data.paymentStatus === 'pending' || data.paymentStatus === 'failed' ? (
        <p className="text-sm">Payment window: about {minutesLeft} minute(s) remaining.</p>
      ) : null}
      <ul className="divide-y divide-gray-100 border-y border-gray-200 text-sm">
        {data.items.map((line) => (
          <li key={line.productId} className="flex justify-between py-2">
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
          <dt>VAT ({data.vatRatePercent}%)</dt>
          <dd>{formatMoney(data.vatTotalMinor, data.currency)}</dd>
        </div>
        <div className="flex justify-between font-semibold">
          <dt>Total</dt>
          <dd>{formatMoney(data.totalPayableMinor, data.currency)}</dd>
        </div>
      </dl>
      {data.availableActions.length > 0 ? (
        <p className="text-sm text-gray-600">
          Available actions: {data.availableActions.join(', ')} (payment simulation in the next
          sprint).
        </p>
      ) : null}
      <Link className="inline-block underline" to="/">
        Back to products
      </Link>
    </div>
  );
}
