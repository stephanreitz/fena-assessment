import { createDb } from './db';

// Background worker (D-08, D-09). The named jobs (expireUnpaidOrders, dispatchPendingEmails)
// arrive with their features in later sprints; for now the process only proves it can start,
// reach the database and stop cleanly.
const db = createDb();
await db.$queryRaw`SELECT 1`;
console.log('[worker] started; no jobs registered yet');

const keepAlive = setInterval(() => {}, 60_000);

async function shutdown() {
  clearInterval(keepAlive);
  await db.$disconnect();
  console.log('[worker] stopped');
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
