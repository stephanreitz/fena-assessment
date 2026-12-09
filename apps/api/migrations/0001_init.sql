-- Initial schema for the orders assessment (PostgreSQL 13+).
-- Money is stored as integer minor units. Timestamps are timestamptz (absolute instants, UTC on the wire).
-- Column names keep the camelCase used by the API so the SQL reads like the domain.

CREATE TYPE "Country" AS ENUM ('GB', 'IE');
CREATE TYPE "Currency" AS ENUM ('GBP', 'EUR');
CREATE TYPE "Category" AS ENUM ('furniture', 'electronics');
CREATE TYPE "OrderStatus" AS ENUM ('open', 'completed', 'cancelled');
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'failed', 'paid', 'expired', 'refunded');
CREATE TYPE "EmailOutboxStatus" AS ENUM ('pending', 'sent', 'failed');

CREATE TABLE "Customer" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "deliveryCountry" "Country" NOT NULL,
  "orderCurrency" "Currency" NOT NULL,
  "completedOrdersCount" INTEGER NOT NULL DEFAULT 0,
  "abandonedOrdersCount" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE "Product" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "shortDescription" TEXT NOT NULL,
  "inStock" INTEGER NOT NULL,
  "allowSellingWhenOutOfStock" BOOLEAN NOT NULL DEFAULT false,
  "category" "Category",
  "gbpMinor" INTEGER,
  "eurMinor" INTEGER
);

CREATE TABLE "DiscountCoupon" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "customerId" UUID NOT NULL REFERENCES "Customer" ("id") ON DELETE RESTRICT,
  "code" TEXT NOT NULL,
  "expired" BOOLEAN NOT NULL DEFAULT false,
  "discountPercentage" INTEGER NOT NULL,
  "category" "Category",
  "usedAt" TIMESTAMPTZ(3),
  UNIQUE ("customerId", "code")
);

CREATE TABLE "Order" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "customerId" UUID NOT NULL REFERENCES "Customer" ("id") ON DELETE RESTRICT,
  "orderStatus" "OrderStatus" NOT NULL,
  "paymentStatus" "PaymentStatus" NOT NULL,
  "currency" "Currency" NOT NULL,
  "deliveryCountry" "Country" NOT NULL,
  "vatRatePercent" INTEGER NOT NULL,
  "couponId" UUID REFERENCES "DiscountCoupon" ("id") ON DELETE SET NULL,
  "couponCode" TEXT,
  "couponDiscountPercentage" INTEGER,
  "subtotalMinor" INTEGER NOT NULL,
  "discountTotalMinor" INTEGER NOT NULL,
  "vatTotalMinor" INTEGER NOT NULL,
  "totalPayableMinor" INTEGER NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "Order_customerId_createdAt_idx" ON "Order" ("customerId", "createdAt");
CREATE INDEX "Order_paymentStatus_expiresAt_idx" ON "Order" ("paymentStatus", "expiresAt");

CREATE TABLE "OrderItem" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL REFERENCES "Order" ("id") ON DELETE CASCADE,
  "productId" UUID NOT NULL REFERENCES "Product" ("id") ON DELETE RESTRICT,
  "productName" TEXT NOT NULL,
  "category" "Category",
  "unitPriceMinor" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  "lineNetMinor" INTEGER NOT NULL,
  "discountMinor" INTEGER NOT NULL,
  "lineAfterDiscountMinor" INTEGER NOT NULL,
  "vatMinor" INTEGER NOT NULL
);

-- Idempotency-Key scope is the customer (D-14). One key maps to exactly one order.
CREATE TABLE "IdempotencyRecord" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "customerId" UUID NOT NULL REFERENCES "Customer" ("id") ON DELETE RESTRICT,
  "key" TEXT NOT NULL,
  "orderId" UUID NOT NULL UNIQUE REFERENCES "Order" ("id") ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  UNIQUE ("customerId", "key")
);

-- Transactional outbox: one confirmation email per paid order, written in the payment transaction (D-11).
CREATE TABLE "EmailOutbox" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL UNIQUE REFERENCES "Order" ("id") ON DELETE CASCADE,
  "toAddress" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "bodyText" TEXT NOT NULL,
  "status" "EmailOutboxStatus" NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "lastError" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "EmailOutbox_status_nextAttemptAt_idx" ON "EmailOutbox" ("status", "nextAttemptAt");
