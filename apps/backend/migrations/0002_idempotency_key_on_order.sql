-- The Idempotency-Key is one-to-one with its order, so it lives on the order itself.
ALTER TABLE "Order" ADD COLUMN "idempotencyKey" TEXT;

UPDATE "Order" AS o
   SET "idempotencyKey" = r.key
  FROM "IdempotencyRecord" AS r
 WHERE r."orderId" = o.id;

-- Every order created through the API has a key; this only covers rows inserted by hand.
UPDATE "Order" SET "idempotencyKey" = id::text WHERE "idempotencyKey" IS NULL;

ALTER TABLE "Order" ALTER COLUMN "idempotencyKey" SET NOT NULL;

-- Scope is the customer: the same key from two customers is two different orders.
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_customerId_idempotencyKey_key" UNIQUE ("customerId", "idempotencyKey");

DROP TABLE "IdempotencyRecord";

-- Nothing reads an order line's category after creation; the discount is already stored per line.
ALTER TABLE "OrderItem" DROP COLUMN "category";
