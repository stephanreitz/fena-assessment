import type { Currency } from '../domain/pricing';
import type { OrderStatus, PaymentStatus } from '../domain/order-status';
import type { Queryable } from '../ports/database';
import { findCustomerByEmail } from '../persistence/catalogue';
import { countCustomerOrders, listCustomerOrderPage } from '../persistence/orders';

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 50;

export type ListOrdersInput = {
  email: string;
  page: number;
  pageSize: number;
  paymentStatus?: PaymentStatus;
};

export type ListedOrder = {
  id: string;
  createdAt: Date;
  totalPayableMinor: number;
  currency: Currency;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
};

export type ListOrdersResult =
  | { ok: true; orders: ListedOrder[]; page: number; pageSize: number; total: number }
  | { ok: false; code: 'CUSTOMER_NOT_FOUND' };

/** Customer-scoped order list (A-17): offset page, optional paymentStatus, createdAt desc. */
export async function listOrders(db: Queryable, input: ListOrdersInput): Promise<ListOrdersResult> {
  const customer = await findCustomerByEmail(db, input.email);
  if (!customer) {
    return { ok: false, code: 'CUSTOMER_NOT_FOUND' };
  }

  const [total, orders] = await Promise.all([
    countCustomerOrders(db, customer.id, input.paymentStatus),
    listCustomerOrderPage(db, {
      customerId: customer.id,
      paymentStatus: input.paymentStatus,
      limit: input.pageSize,
      offset: (input.page - 1) * input.pageSize,
    }),
  ]);

  return {
    ok: true,
    orders,
    page: input.page,
    pageSize: input.pageSize,
    total,
  };
}
