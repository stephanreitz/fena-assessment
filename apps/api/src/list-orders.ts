import type { PaymentStatus } from './generated/prisma/client';
import type { Db } from './db';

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
  currency: 'GBP' | 'EUR';
  orderStatus: 'open' | 'completed' | 'cancelled';
  paymentStatus: PaymentStatus;
};

export type ListOrdersResult =
  | { ok: true; orders: ListedOrder[]; page: number; pageSize: number; total: number }
  | { ok: false; code: 'CUSTOMER_NOT_FOUND' };

/** Customer-scoped order list (A-17): offset page, optional paymentStatus, createdAt desc. */
export async function listOrders(db: Db, input: ListOrdersInput): Promise<ListOrdersResult> {
  const customer = await db.customer.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (!customer) {
    return { ok: false, code: 'CUSTOMER_NOT_FOUND' };
  }

  const where = {
    customerId: customer.id,
    ...(input.paymentStatus ? { paymentStatus: input.paymentStatus } : {}),
  };

  const [total, rows] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      select: {
        id: true,
        createdAt: true,
        totalPayableMinor: true,
        currency: true,
        orderStatus: true,
        paymentStatus: true,
      },
    }),
  ]);

  return {
    ok: true,
    orders: rows,
    page: input.page,
    pageSize: input.pageSize,
    total,
  };
}
