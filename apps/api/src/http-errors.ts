/** Shared API error body (D-16). */
export function errorBody(code: string, message: string, details: unknown = null) {
  return { error: { code, message, details } };
}

export const quoteErrorHttp: Record<
  string,
  { status: 400 | 409 | 422; message: string }
> = {
  CUSTOMER_NOT_FOUND: { status: 422, message: 'No customer found for this email' },
  // A-09: quantity / line-count violations are validation errors.
  TOO_MANY_LINES: { status: 400, message: 'An order may have at most 50 distinct products' },
  QUANTITY_EXCEEDED: {
    status: 400,
    message: 'Quantity per product must be between 1 and 99 after merging duplicates',
  },
  PRODUCT_NOT_FOUND: { status: 422, message: 'One or more products were not found' },
  PRODUCT_UNAVAILABLE_IN_CURRENCY: {
    status: 422,
    message: 'A product has no price in the customer currency',
  },
  INSUFFICIENT_STOCK: { status: 409, message: 'Insufficient stock for one or more products' },
  COUPON_NOT_FOUND: { status: 422, message: 'Coupon not found for this customer' },
  COUPON_EXPIRED: { status: 422, message: 'Coupon has expired' },
  COUPON_ALREADY_USED: { status: 422, message: 'Coupon has already been used' },
  COUPON_CATEGORY_MISMATCH: {
    status: 422,
    message: 'Coupon category does not match any item in the order',
  },
};
