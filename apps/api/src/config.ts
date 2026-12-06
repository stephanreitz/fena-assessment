// Defaults match docker-compose.yml, so no .env file is needed locally (D-21).
export const config = {
  databaseUrl: process.env.DATABASE_URL ?? 'postgresql://orders:orders@localhost:5433/orders',
  apiPort: Number(process.env.API_PORT ?? 3001),
  // Payment window from order creation (P-02); overridable for demos (D-21).
  orderExpiryMinutes: Number(process.env.ORDER_EXPIRY_MINUTES ?? 10),
  // How often the worker scans for unpaid orders past expiresAt (D-10).
  expiryScanIntervalMs: Number(process.env.EXPIRY_SCAN_INTERVAL_MS ?? 5000),
  // Same cadence used for email outbox dispatch (D-11).
  emailScanIntervalMs: Number(process.env.EMAIL_SCAN_INTERVAL_MS ?? 5000),
  // Simulated provider fails while outbox.attempts < this value (D-11 demo).
  emailFailTimes: Number(process.env.EMAIL_FAIL_TIMES ?? 0),
};
