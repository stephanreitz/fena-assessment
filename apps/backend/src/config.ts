import { z } from 'zod';
import { PAYMENT_WINDOW_MINUTES } from './core/domain/order-status';

// Defaults match docker-compose.yml, so no .env file is needed locally.
// Invalid values stop the process at startup instead of turning into NaN at runtime.
const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1).default('postgresql://orders:orders@localhost:5433/orders'),
  API_PORT: positiveInt(3001),
  // Payment window from order creation; lower it for the expiry demo.
  ORDER_EXPIRY_MINUTES: positiveInt(PAYMENT_WINDOW_MINUTES),
  // How often the worker scans for unpaid orders past expiresAt.
  EXPIRY_SCAN_INTERVAL_MS: positiveInt(5000),
  // How often the worker dispatches confirmation emails from the outbox.
  EMAIL_SCAN_INTERVAL_MS: positiveInt(5000),
  // Simulated provider: the first N sends of each email fail (retry demo).
  EMAIL_FAIL_TIMES: z.coerce.number().int().min(0).default(0),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  for (const issue of parsed.error.issues) {
    console.error(`Invalid environment variable ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const env = parsed.data;

export const config = {
  databaseUrl: env.DATABASE_URL,
  apiPort: env.API_PORT,
  orderExpiryMinutes: env.ORDER_EXPIRY_MINUTES,
  expiryScanIntervalMs: env.EXPIRY_SCAN_INTERVAL_MS,
  emailScanIntervalMs: env.EMAIL_SCAN_INTERVAL_MS,
  emailFailTimes: env.EMAIL_FAIL_TIMES,
};
