-- The order keeps a snapshot of its coupon (code + percentage). The link to the coupon may become
-- NULL when the coupon is deleted, but the snapshot stays: so the code and the percentage are
-- always set together, and a linked coupon always has its snapshot.
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_coupon_snapshot_check" CHECK (
    ("couponCode" IS NULL) = ("couponDiscountPercentage" IS NULL)
    AND ("couponId" IS NULL OR "couponCode" IS NOT NULL)
  );
