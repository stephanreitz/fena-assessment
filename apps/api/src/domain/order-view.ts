import { availableActions, type OrderAction } from './order-actions';
import type { Category, Country, Currency } from './pricing';
import type { OrderStatus, PaymentStatus } from './order-status';

export type OrderItemView = {
  productId: string;
  productName: string;
  category: Category;
  unitPriceMinor: number;
  quantity: number;
  lineNetMinor: number;
  discountMinor: number;
  lineAfterDiscountMinor: number;
  vatMinor: number;
};

/** An order as stored, including the references the use cases need internally. */
export type OrderRecord = {
  id: string;
  customerId: string;
  couponId: string | null;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  currency: Currency;
  deliveryCountry: Country;
  vatRatePercent: number;
  couponCode: string | null;
  couponDiscountPercentage: number | null;
  items: OrderItemView[];
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
  createdAt: Date;
  expiresAt: Date;
};

/** What the API returns for an order. */
export type CreatedOrder = {
  id: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  currency: Currency;
  deliveryCountry: Country;
  vatRatePercent: number;
  couponCode: string | null;
  couponDiscountPercentage: number | null;
  items: OrderItemView[];
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
  createdAt: Date;
  expiresAt: Date;
  availableActions: OrderAction[];
};

export function toCreatedOrder(order: OrderRecord): CreatedOrder {
  return {
    id: order.id,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    deliveryCountry: order.deliveryCountry,
    vatRatePercent: order.vatRatePercent,
    couponCode: order.couponCode,
    couponDiscountPercentage: order.couponDiscountPercentage,
    items: order.items,
    subtotalMinor: order.subtotalMinor,
    discountTotalMinor: order.discountTotalMinor,
    vatTotalMinor: order.vatTotalMinor,
    totalPayableMinor: order.totalPayableMinor,
    createdAt: order.createdAt,
    expiresAt: order.expiresAt,
    availableActions: availableActions(order.orderStatus, order.paymentStatus),
  };
}
