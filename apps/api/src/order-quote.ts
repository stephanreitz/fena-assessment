import { evaluateCoupon, normalizeCouponCode } from './coupons';
import type { Db } from './db';
import { mergeOrderItems, type OrderItemInput } from './order-items';
import {
  priceOrder,
  type Category,
  type Country,
  type Currency,
} from './pricing';

// Shared preview/create pricing path (A-02, A-18, D-15). Does not mutate stock or coupons.

export type QuoteRejectionCode =
  | 'CUSTOMER_NOT_FOUND'
  | 'TOO_MANY_LINES'
  | 'QUANTITY_EXCEEDED'
  | 'PRODUCT_NOT_FOUND'
  | 'PRODUCT_UNAVAILABLE_IN_CURRENCY'
  | 'INSUFFICIENT_STOCK'
  | 'COUPON_NOT_FOUND'
  | 'COUPON_EXPIRED'
  | 'COUPON_ALREADY_USED'
  | 'COUPON_CATEGORY_MISMATCH';

export type QuotedLine = {
  productId: string;
  productName: string;
  category: Category;
  unitPriceMinor: number;
  quantity: number;
  lineNetMinor: number;
  discountMinor: number;
  lineAfterDiscountMinor: number;
  vatMinor: number;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
};

export type OrderQuote = {
  customerId: string;
  currency: Currency;
  deliveryCountry: Country;
  vatRatePercent: number;
  couponId: string | null;
  couponCode: string | null;
  couponDiscountPercentage: number | null;
  items: QuotedLine[];
  subtotalMinor: number;
  discountTotalMinor: number;
  vatTotalMinor: number;
  totalPayableMinor: number;
};

export type BuildOrderQuoteResult =
  | { ok: true; quote: OrderQuote }
  | { ok: false; code: QuoteRejectionCode; details?: unknown };

function unitPriceForCurrency(
  product: { gbpMinor: number | null; eurMinor: number | null },
  currency: Currency,
): number | null {
  return currency === 'GBP' ? product.gbpMinor : product.eurMinor;
}

export async function buildOrderQuote(
  db: Db,
  input: {
    email: string;
    items: OrderItemInput[];
    couponCode?: string | null;
  },
): Promise<BuildOrderQuoteResult> {
  const customer = await db.customer.findUnique({
    where: { email: input.email },
    select: { id: true, orderCurrency: true, deliveryCountry: true },
  });
  if (!customer) return { ok: false, code: 'CUSTOMER_NOT_FOUND' };

  const merged = mergeOrderItems(input.items);
  if (!merged.ok) return { ok: false, code: merged.code };

  const productIds = merged.lines.map((line) => line.productId);
  const products = await db.product.findMany({ where: { id: { in: productIds } } });
  const byId = new Map(products.map((product) => [product.id, product]));

  const prepared: {
    productId: string;
    productName: string;
    category: Category;
    unitPriceMinor: number;
    quantity: number;
    inStock: number;
    allowSellingWhenOutOfStock: boolean;
  }[] = [];

  const shortages: {
    productId: string;
    productName: string;
    requested: number;
    inStock: number;
  }[] = [];

  for (const line of merged.lines) {
    const product = byId.get(line.productId);
    if (!product) {
      return { ok: false, code: 'PRODUCT_NOT_FOUND', details: { productId: line.productId } };
    }
    const unitPriceMinor = unitPriceForCurrency(product, customer.orderCurrency);
    if (unitPriceMinor === null) {
      return {
        ok: false,
        code: 'PRODUCT_UNAVAILABLE_IN_CURRENCY',
        details: { productId: product.id, currency: customer.orderCurrency },
      };
    }
    if (!product.allowSellingWhenOutOfStock && product.inStock < line.quantity) {
      shortages.push({
        productId: product.id,
        productName: product.name,
        requested: line.quantity,
        inStock: product.inStock,
      });
    }
    prepared.push({
      productId: product.id,
      productName: product.name,
      category: product.category,
      unitPriceMinor,
      quantity: line.quantity,
      inStock: product.inStock,
      allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
    });
  }

  if (shortages.length > 0) {
    return { ok: false, code: 'INSUFFICIENT_STOCK', details: { items: shortages } };
  }

  const typedCode =
    input.couponCode === undefined || input.couponCode === null || input.couponCode.trim() === ''
      ? null
      : normalizeCouponCode(input.couponCode);

  let couponId: string | null = null;
  let couponCode: string | null = null;
  let couponDiscountPercentage: number | null = null;
  let couponForPricing: { discountPercentage: number; category: Category } | null = null;

  if (typedCode !== null) {
    const coupon = await db.discountCoupon.findUnique({
      where: {
        customerId_code: { customerId: customer.id, code: typedCode },
      },
    });
    if (!coupon) return { ok: false, code: 'COUPON_NOT_FOUND' };
    const evaluation = evaluateCoupon({
      coupon: {
        expired: coupon.expired,
        usedAt: coupon.usedAt,
        category: coupon.category,
        discountPercentage: coupon.discountPercentage,
      },
      lineCategories: prepared.map((line) => line.category),
    });
    if (!evaluation.ok) return { ok: false, code: evaluation.code };
    couponId = coupon.id;
    couponCode = coupon.code;
    couponDiscountPercentage = coupon.discountPercentage;
    couponForPricing = {
      discountPercentage: coupon.discountPercentage,
      category: coupon.category,
    };
  }

  const priced = priceOrder({
    deliveryCountry: customer.deliveryCountry,
    coupon: couponForPricing,
    lines: prepared.map((line) => ({
      unitPriceMinor: line.unitPriceMinor,
      quantity: line.quantity,
      category: line.category,
    })),
  });

  return {
    ok: true,
    quote: {
      customerId: customer.id,
      currency: customer.orderCurrency,
      deliveryCountry: customer.deliveryCountry,
      vatRatePercent: priced.vatRatePercent,
      couponId,
      couponCode,
      couponDiscountPercentage,
      items: prepared.map((line, index) => {
        const pricedLine = priced.lines[index]!;
        return {
          productId: line.productId,
          productName: line.productName,
          category: line.category,
          unitPriceMinor: line.unitPriceMinor,
          quantity: line.quantity,
          lineNetMinor: pricedLine.lineNetMinor,
          discountMinor: pricedLine.discountMinor,
          lineAfterDiscountMinor: pricedLine.netAfterDiscountMinor,
          vatMinor: pricedLine.vatMinor,
          inStock: line.inStock,
          allowSellingWhenOutOfStock: line.allowSellingWhenOutOfStock,
        };
      }),
      subtotalMinor: priced.subtotalNetMinor,
      discountTotalMinor: priced.discountTotalMinor,
      vatTotalMinor: priced.vatTotalMinor,
      totalPayableMinor: priced.totalPayableMinor,
    },
  };
}
