import { createSimulatedEmailProvider } from '../core/adapters/simulated-email-provider';
import { createDatabase } from '../core/adapters/postgres-database';
import { config } from '../config';
import { expireUnpaidOrders } from '../core/use-cases/expire-orders';
import { dispatchPendingEmails } from '../core/use-cases/dispatch-emails';
import { workerLog } from './worker-log';

// Background job process: two interval jobs (expiry, email outbox), same codebase as the API.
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

// The pass in progress for each job: a new tick is skipped while one runs, and shutdown waits for it.
let expirePass: Promise<void> | null = null;
let emailPass: Promise<void> | null = null;

async function expireOnce() {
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
  }
}

async function emailOnce() {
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
  }
}

function runExpirePass() {
  expirePass ??= expireOnce().finally(() => {
    expirePass = null;
  });
}

function runEmailPass() {
  emailPass ??= emailOnce().finally(() => {
    emailPass = null;
  });
}

const expireScan = setInterval(runExpirePass, config.expiryScanIntervalMs);
const emailScan = setInterval(runEmailPass, config.emailScanIntervalMs);
runExpirePass();
runEmailPass();

async function shutdown() {
  clearInterval(expireScan);
  clearInterval(emailScan);
  // Let the running passes finish before the pool closes under them.
  await Promise.allSettled([expirePass, emailPass]);
  await db.close();
  workerLog('info', 'worker stopped', { job: 'shutdown' });
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
