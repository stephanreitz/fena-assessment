// Quantity and line limits (A-09).

export const MAX_QUANTITY_PER_PRODUCT = 99;
export const MAX_ORDER_LINES = 50;

export type OrderItemInput = {
  productId: string;
  quantity: number;
};

export type MergeOrderItemsResult =
  | { ok: true; lines: OrderItemInput[] }
  | { ok: false; code: 'TOO_MANY_LINES' | 'QUANTITY_EXCEEDED' };

/** Merge duplicate product ids by summing quantities, then enforce A-09 caps. */
export function mergeOrderItems(items: OrderItemInput[]): MergeOrderItemsResult {
  const quantities = new Map<string, number>();
  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }

  if (quantities.size > MAX_ORDER_LINES) {
    return { ok: false, code: 'TOO_MANY_LINES' };
  }

  const lines: OrderItemInput[] = [];
  for (const [productId, quantity] of quantities) {
    if (quantity > MAX_QUANTITY_PER_PRODUCT) {
      return { ok: false, code: 'QUANTITY_EXCEEDED' };
    }
    lines.push({ productId, quantity });
  }
  return { ok: true, lines };
}
