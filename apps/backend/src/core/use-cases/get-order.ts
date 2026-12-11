import { toCreatedOrder, type CreatedOrder } from '../domain/order-view';
import type { Queryable } from '../ports/database';
import { findCustomerByEmail } from '../persistence/catalogue';
import { findOrder } from '../persistence/orders';

export type GetOrderResult =
  { ok: true; order: CreatedOrder } | { ok: false; code: 'CUSTOMER_NOT_FOUND' | 'ORDER_NOT_FOUND' };

/** One order of the identified customer; another customer's order reads as not found. */
export async function getOrder(
  db: Queryable,
  input: { email: string; orderId: string },
): Promise<GetOrderResult> {
  const customer = await findCustomerByEmail(db, input.email);
  if (!customer) return { ok: false, code: 'CUSTOMER_NOT_FOUND' };

  const order = await findOrder(db, input.orderId, customer.id);
  if (!order) return { ok: false, code: 'ORDER_NOT_FOUND' };

  return { ok: true, order: toCreatedOrder(order) };
}
