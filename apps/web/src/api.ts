export type Currency = 'GBP' | 'EUR';
export type Country = 'GB' | 'IE';

export type Product = {
  id: string;
  name: string;
  shortDescription: string;
  category: 'furniture' | 'electronics' | null;
  // null: the product has no price in the requested currency (A-05).
  priceMinor: number | null;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
};

export type ApiError = {
  error: { code: string; message: string; details: unknown };
};

export type CustomerIdentity = {
  orderCurrency: Currency;
  deliveryCountry: Country;
};

export type OrderLine = {
  productId: string;
  productName: string;
  category: 'furniture' | 'electronics' | null;
  unitPriceMinor: number;
  quantity: number;
  lineNetMinor: number;
  discountMinor: number;
  lineAfterDiscountMinor: number;
  vatMinor: number;
};

export type OrderPreview = {
  currency: Currency;
  deliveryCountry: Country;
  vatRatePercent: number;
  couponCode: string | null;
  couponDiscountPercentage: number | null;
  items: OrderLine[];
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
};

export type Order = OrderPreview & {
  id: string;
  orderStatus: 'open' | 'completed' | 'cancelled';
  paymentStatus: 'pending' | 'failed' | 'paid' | 'expired' | 'refunded';
  createdAt: string;
  expiresAt: string;
  availableActions: ('pay_success' | 'pay_failure' | 'request_refund')[];
};

export type PaymentStatus = Order['paymentStatus'];

export type OrderListItem = {
  id: string;
  createdAt: string;
  totalPayableMinor: number;
  currency: Currency;
  orderStatus: Order['orderStatus'];
  paymentStatus: PaymentStatus;
};

export type OrderList = {
  orders: OrderListItem[];
  page: number;
  pageSize: number;
  total: number;
};

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

export async function fetchProducts(currency: Currency): Promise<Product[]> {
  const response = await fetch(`/api/products?currency=${currency}`);
  if (!response.ok) throw new Error('Could not load the products.');
  const body = await readJson<{ products: Product[] }>(response);
  return body.products;
}

export async function identifyCustomer(email: string): Promise<CustomerIdentity> {
  const response = await fetch('/api/customer', {
    headers: { 'X-Customer-Email': email },
  });
  if (response.ok) return readJson<CustomerIdentity>(response);
  const body = await readJson<ApiError>(response);
  throw Object.assign(new Error(body.error.message), { code: body.error.code, status: response.status });
}

export async function previewOrder(input: {
  email: string;
  items: { productId: string; quantity: number }[];
  couponCode?: string | null;
}): Promise<OrderPreview> {
  const response = await fetch('/api/orders/preview', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Customer-Email': input.email,
    },
    body: JSON.stringify({
      items: input.items,
      couponCode: input.couponCode || null,
    }),
  });
  if (response.ok) return readJson<OrderPreview>(response);
  const body = await readJson<ApiError>(response);
  throw Object.assign(new Error(body.error.message), { code: body.error.code, status: response.status });
}

export async function createOrder(input: {
  email: string;
  items: { productId: string; quantity: number }[];
  couponCode?: string | null;
  idempotencyKey: string;
}): Promise<Order> {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Customer-Email': input.email,
      'Idempotency-Key': input.idempotencyKey,
    },
    body: JSON.stringify({
      items: input.items,
      couponCode: input.couponCode || null,
    }),
  });
  if (response.ok) return readJson<Order>(response);
  const body = await readJson<ApiError>(response);
  throw Object.assign(new Error(body.error.message), { code: body.error.code, status: response.status });
}

export async function fetchOrder(email: string, orderId: string): Promise<Order> {
  const response = await fetch(`/api/orders/${orderId}`, {
    headers: { 'X-Customer-Email': email },
  });
  if (response.ok) return readJson<Order>(response);
  const body = await readJson<ApiError>(response);
  throw Object.assign(new Error(body.error.message), { code: body.error.code, status: response.status });
}

export async function fetchOrders(
  email: string,
  opts: { page?: number; pageSize?: number; paymentStatus?: PaymentStatus } = {},
): Promise<OrderList> {
  const params = new URLSearchParams();
  if (opts.page) params.set('page', String(opts.page));
  if (opts.pageSize) params.set('pageSize', String(opts.pageSize));
  if (opts.paymentStatus) params.set('paymentStatus', opts.paymentStatus);
  const query = params.toString();
  const response = await fetch(`/api/orders${query ? `?${query}` : ''}`, {
    headers: { 'X-Customer-Email': email },
  });
  if (response.ok) return readJson<OrderList>(response);
  const body = await readJson<ApiError>(response);
  throw Object.assign(new Error(body.error.message), { code: body.error.code, status: response.status });
}

export async function payOrder(
  email: string,
  orderId: string,
  result: 'success' | 'failure',
): Promise<Order> {
  const response = await fetch(`/api/orders/${orderId}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Customer-Email': email,
    },
    body: JSON.stringify({ result }),
  });
  if (response.ok) return readJson<Order>(response);
  const body = await readJson<ApiError>(response);
  throw Object.assign(new Error(body.error.message), { code: body.error.code, status: response.status });
}

export async function refundOrder(email: string, orderId: string): Promise<Order> {
  const response = await fetch(`/api/orders/${orderId}/refund`, {
    method: 'POST',
    headers: { 'X-Customer-Email': email },
  });
  if (response.ok) return readJson<Order>(response);
  const body = await readJson<ApiError>(response);
  throw Object.assign(new Error(body.error.message), { code: body.error.code, status: response.status });
}
