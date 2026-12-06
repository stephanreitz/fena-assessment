import { useCallback, useEffect, useState } from 'react';

export type CartItem = { productId: string; quantity: number };

const STORAGE_KEY = 'fena.cart';

function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        typeof item?.productId === 'string' &&
        Number.isInteger(item.quantity) &&
        item.quantity >= 1 &&
        item.quantity <= 99,
    );
  } catch {
    return [];
  }
}

function writeCart(items: CartItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

/** Cart lives only in the browser (A-02). */
export function useCart() {
  const [items, setItems] = useState<CartItem[]>(() =>
    typeof localStorage === 'undefined' ? [] : readCart(),
  );

  useEffect(() => {
    writeCart(items);
  }, [items]);

  const add = useCallback((productId: string, quantity = 1) => {
    setItems((current) => {
      const existing = current.find((item) => item.productId === productId);
      if (!existing) return [...current, { productId, quantity: Math.min(99, quantity) }];
      return current.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(99, item.quantity + quantity) }
          : item,
      );
    });
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setItems((current) => {
      if (quantity < 1) return current.filter((item) => item.productId !== productId);
      return current.map((item) =>
        item.productId === productId ? { ...item, quantity: Math.min(99, quantity) } : item,
      );
    });
  }, []);

  const remove = useCallback((productId: string) => {
    setItems((current) => current.filter((item) => item.productId !== productId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  return { items, add, setQuantity, remove, clear, count };
}
