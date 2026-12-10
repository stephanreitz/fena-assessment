import type { OrderPreview, StockShortageItem } from './api';
import { formatMoney } from './format';

/** Lines and totals of an order or of a checkout review: same layout in both places. */
export function OrderSummary({ order }: { order: OrderPreview }) {
  const money = (minor: number) => formatMoney(minor, order.currency);
  return (
    <>
      <ul className="divide-y divide-line-soft border-y border-line text-sm">
        {order.items.map((line) => (
          <li key={line.productId} className="flex justify-between gap-3 py-2 text-primary">
            <span>
              {line.productName} × {line.quantity}
            </span>
            <span>{money(line.lineNetMinor)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal (excluding VAT)</dt>
          <dd>{money(order.subtotalMinor)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Discount</dt>
          <dd>−{money(order.discountTotalMinor)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>VAT ({order.vatRatePercent}%)</dt>
          <dd>{money(order.vatTotalMinor)}</dd>
        </div>
        <div className="flex justify-between text-base font-semibold text-primary">
          <dt>Total payable</dt>
          <dd>{money(order.totalPayableMinor)}</dd>
        </div>
      </dl>
    </>
  );
}

/** Products the stock cannot cover, as returned in an INSUFFICIENT_STOCK error. */
export function StockShortageList({ items }: { items: StockShortageItem[] }) {
  return (
    <ul className="list-disc pl-5">
      {items.map((item) => (
        <li key={item.productId}>
          <strong>{item.productName}</strong>: you asked for {item.requested},{' '}
          {item.inStock === 0 ? 'none in stock' : `only ${item.inStock} in stock`}
        </li>
      ))}
    </ul>
  );
}
