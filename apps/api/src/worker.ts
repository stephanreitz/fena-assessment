import { config } from './config';
import { createDb } from './db';
import { expireUnpaidOrders } from './expire-orders';

// Background worker (D-08, D-09, D-10). Named jobs run on their own interval.
const db = createDb();
await db.$queryRaw`SELECT 1`;
console.log(
  `[worker] started; expireUnpaidOrders every ${config.expiryScanIntervalMs}ms`,
);

let running = false;

async function runExpirePass() {
  if (running) return;
  running = true;
  try {
    const result = await expireUnpaidOrders(db);
    if (result.expired > 0) {
      console.log(
        `[worker] expireUnpaidOrders examined=${result.examined} expired=${result.expired}`,
      );
    }
  } catch (error) {
    console.error('[worker] expireUnpaidOrders failed', error);
  } finally {
    running = false;
  }
}

const scan = setInterval(() => {
  void runExpirePass();
}, config.expiryScanIntervalMs);
void runExpirePass();

async function shutdown() {
  clearInterval(scan);
  await db.$disconnect();
  console.log('[worker] stopped');
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
