import { afterAll, describe, expect, it } from 'vitest';
import { createSimulatedEmailProvider } from '../src/core/adapters/simulated-email-provider';
import { createDatabase } from '../src/core/adapters/postgres-database';
import { EMAIL_MAX_ATTEMPTS } from '../src/core/domain/email-backoff';
import { createOrder } from '../src/core/use-cases/create-order';
import { dispatchPendingEmails } from '../src/core/use-cases/dispatch-emails';
import { payOrder } from '../src/core/use-cases/pay-order';
import { TEST_DATABASE_URL } from './test-database';
import {
  clearOrders,
  orderRow,
  outboxRow,
  resetCouponUsage,
  setOutboxNextAttempt,
  setStockByName,
  productIdByName,
} from './helpers';

const db = createDatabase(TEST_DATABASE_URL);

afterAll(async () => {
  await db.close();
});

async function paidOrderWithOutbox(key: string) {
  await clearOrders(db);
  await resetCouponUsage(db);
  await setStockByName(db, 'Ceramic Mug Set', 100);
  const mug = await productIdByName(db, 'Ceramic Mug Set');
  const created = await createOrder(db, {
    email: 'declan.ie@example.com',
    items: [{ productId: mug, quantity: 1 }],
    idempotencyKey: key,
  });
  if (!created.ok) throw new Error('create failed');
  const paid = await payOrder(db, {
    email: 'declan.ie@example.com',
    orderId: created.order.id,
    result: 'success',
  });
  if (!paid.ok) throw new Error('pay failed');
  return created.order.id;
}

describe('dispatchPendingEmails', () => {
  it('sends a pending outbox row and marks it sent', async () => {
    const orderId = await paidOrderWithOutbox('email-send');
    const logs: string[] = [];
    const provider = createSimulatedEmailProvider({
      failTimes: 0,
      log: (line) => logs.push(line),
    });
    const now = new Date('2026-12-06T15:00:00.000Z');
    await setOutboxNextAttempt(db, orderId, now);

    const result = await dispatchPendingEmails(db, provider, { now });
    expect(result).toMatchObject({ claimed: 1, sent: 1 });
    const row = await outboxRow(db, orderId);
    expect(row.status).toBe('sent');
    expect(logs[0]).toContain('declan.ie@example.com');

    expect((await orderRow(db, orderId)).paymentStatus).toBe('paid');
  });

  it('retries after a simulated failure without changing payment', async () => {
    const orderId = await paidOrderWithOutbox('email-retry');
    const provider = createSimulatedEmailProvider({ failTimes: 1, log: () => undefined });
    const now = new Date('2026-12-06T15:00:00.000Z');
    await setOutboxNextAttempt(db, orderId, now);

    const first = await dispatchPendingEmails(db, provider, { now });
    expect(first.failedTemporary).toBe(1);
    let row = await outboxRow(db, orderId);
    expect(row.status).toBe('pending');
    expect(row.attempts).toBe(1);
    expect(row.nextAttemptAt.getTime()).toBeGreaterThan(now.getTime());

    const second = await dispatchPendingEmails(db, provider, { now: row.nextAttemptAt });
    expect(second.sent).toBe(1);
    row = await outboxRow(db, orderId);
    expect(row.status).toBe('sent');

    expect((await orderRow(db, orderId)).paymentStatus).toBe('paid');
  });

  it('marks permanent failure after max attempts', async () => {
    const orderId = await paidOrderWithOutbox('email-perm');
    const provider = createSimulatedEmailProvider({
      failTimes: EMAIL_MAX_ATTEMPTS,
      log: () => undefined,
    });
    let now = new Date('2026-12-06T15:00:00.000Z');

    for (let i = 0; i < EMAIL_MAX_ATTEMPTS; i += 1) {
      await setOutboxNextAttempt(db, orderId, now);
      await dispatchPendingEmails(db, provider, { now });
      now = new Date(now.getTime() + 3_600_000);
    }

    const row = await outboxRow(db, orderId);
    expect(row.status).toBe('failed');
    expect(row.attempts).toBe(EMAIL_MAX_ATTEMPTS);

    expect((await orderRow(db, orderId)).paymentStatus).toBe('paid');
  });
});
