import { Link } from 'react-router-dom';

/** Full list with filters lands in S5 (A-17). For now, point the customer to recent order URLs. */
export function OrdersPage({ email }: { email: string | null }) {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">My orders</h1>
      {!email ? (
        <p>
          Identify yourself at{' '}
          <Link className="underline" to="/checkout">
            checkout
          </Link>{' '}
          first. Order listing arrives in a later sprint.
        </p>
      ) : (
        <p className="text-sm text-gray-600">
          Signed in as {email}. Open an order from the confirmation page after checkout. A full
          list will be added in sprint 5.
        </p>
      )}
    </div>
  );
}
