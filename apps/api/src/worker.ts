import { createSimulatedEmailProvider } from './adapters/simulated-email-provider';
import { createDatabase } from './adapters/postgres-database';
import { config } from './config';
import { expireUnpaidOrders } from './use-cases/expire-orders';
import { dispatchPendingEmails } from './use-cases/dispatch-emails';
import { workerLog } from './worker-log';

// Background job process (D-08, D-09, D-10, D-11): one loop, two jobs, same codebase as the API.
// PostgreSQL is the queue, so several copies can run safely (row locks and conditional updates).
const db = createDatabase(config.databaseUrl);
const emailProvider = createSimulatedEmailProvider({
  failTimes: config.emailFailTimes,
});

await db.query('SELECT 1');
workerLog('info', 'worker started', {
  job: 'bootstrap',
  expiryScanIntervalMs: config.expiryScanIntervalMs,
  emailScanIntervalMs: config.emailScanIntervalMs,
  emailFailTimes: config.emailFailTimes,
});

let expireRunning = false;
let emailRunning = false;

async function runExpirePass() {
  if (expireRunning) return;
  expireRunning = true;
  try {
    const result = await expireUnpaidOrders(db);
    if (result.expired > 0) {
      workerLog('info', 'expireUnpaidOrders completed', {
        job: 'expireUnpaidOrders',
        examined: result.examined,
        expired: result.expired,
      });
    }
  } catch (error) {
    workerLog('error', 'expireUnpaidOrders failed', {
      job: 'expireUnpaidOrders',
      err: error instanceof Error ? error.message : String(error),
    });
  } finally {
    expireRunning = false;
  }
}

async function runEmailPass() {
  if (emailRunning) return;
  emailRunning = true;
  try {
    const result = await dispatchPendingEmails(db, emailProvider);
    if (result.claimed > 0) {
      workerLog('info', 'dispatchPendingEmails completed', {
        job: 'dispatchPendingEmails',
        claimed: result.claimed,
        sent: result.sent,
        failedTemporary: result.failedTemporary,
        failedPermanent: result.failedPermanent,
      });
    }
  } catch (error) {
    workerLog('error', 'dispatchPendingEmails failed', {
      job: 'dispatchPendingEmails',
      err: error instanceof Error ? error.message : String(error),
    });
  } finally {
    emailRunning = false;
  }
}

const expireScan = setInterval(() => {
  void runExpirePass();
}, config.expiryScanIntervalMs);
const emailScan = setInterval(() => {
  void runEmailPass();
}, config.emailScanIntervalMs);
void runExpirePass();
void runEmailPass();

async function shutdown() {
  clearInterval(expireScan);
  clearInterval(emailScan);
  await db.close();
  workerLog('info', 'worker stopped', { job: 'shutdown' });
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
