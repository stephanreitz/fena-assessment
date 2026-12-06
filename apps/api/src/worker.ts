import { config } from './config';
import { createDb } from './db';
import { dispatchPendingEmails } from './dispatch-emails';
import { createSimulatedEmailProvider } from './email-provider';
import { expireUnpaidOrders } from './expire-orders';

// Background worker (D-08, D-09, D-10, D-11). Named jobs run on intervals.
const db = createDb();
const emailProvider = createSimulatedEmailProvider({
  failTimes: config.emailFailTimes,
});

await db.$queryRaw`SELECT 1`;
console.log(
  `[worker] started; expire every ${config.expiryScanIntervalMs}ms; email every ${config.emailScanIntervalMs}ms; EMAIL_FAIL_TIMES=${config.emailFailTimes}`,
);

let expireRunning = false;
let emailRunning = false;

async function runExpirePass() {
  if (expireRunning) return;
  expireRunning = true;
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
    expireRunning = false;
  }
}

async function runEmailPass() {
  if (emailRunning) return;
  emailRunning = true;
  try {
    const result = await dispatchPendingEmails(db, emailProvider);
    if (result.claimed > 0) {
      console.log(
        `[worker] dispatchPendingEmails claimed=${result.claimed} sent=${result.sent} tempFail=${result.failedTemporary} permFail=${result.failedPermanent}`,
      );
    }
  } catch (error) {
    console.error('[worker] dispatchPendingEmails failed', error);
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
  await db.$disconnect();
  console.log('[worker] stopped');
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
