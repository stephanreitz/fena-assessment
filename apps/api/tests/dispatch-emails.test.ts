import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOrder } from '../src/create-order';
import { createDb } from '../src/db';
import { dispatchPendingEmails } from '../src/dispatch-emails';
import { EMAIL_MAX_ATTEMPTS } from '../src/email-backoff';
import { createSimulatedEmailProvider } from '../src/email-provider';
import { payOrder } from '../src/pay-order';

const db = createDb();

beforeAll(async () => {
  await db.$queryRaw`SELECT 1`;
});

afterAll(async () => {
  await db.$disconnect();
});

async function reset() {
  await db.emailOutbox.deleteMany();
  await db.idempotencyRecord.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.product.updateMany({
    where: { name: 'Ceramic Mug Set' },
    data: { inStock: 100 },
  });
}

async function paidOrderWithOutbox(key: string) {
  await reset();
  const mug = await db.product.findFirstOrThrow({ where: { name: 'Ceramic Mug Set' } });
  const created = await createOrder(db, {
    email: 'declan.ie@example.com',
    items: [{ productId: mug.id, quantity: 1 }],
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

describe('dispatchPendingEmails (D-11, A-15)', () => {
  it('sends a pending outbox row and marks it sent', async () => {
    const orderId = await paidOrderWithOutbox('email-send');
    const logs: string[] = [];
    const provider = createSimulatedEmailProvider({
      failTimes: 0,
      log: (line) => logs.push(line),
    });
    const now = new Date('2026-12-06T15:00:00.000Z');
    await db.emailOutbox.update({ where: { orderId }, data: { nextAttemptAt: now } });

    const result = await dispatchPendingEmails(db, provider, { now });
    expect(result).toMatchObject({ claimed: 1, sent: 1 });
    const row = await db.emailOutbox.findUniqueOrThrow({ where: { orderId } });
    expect(row.status).toBe('sent');
    expect(logs[0]).toContain('declan.ie@example.com');

    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.paymentStatus).toBe('paid');
  });

  it('retries after a simulated failure without changing payment', async () => {
    const orderId = await paidOrderWithOutbox('email-retry');
    const provider = createSimulatedEmailProvider({ failTimes: 1 });
    const now = new Date('2026-12-06T15:00:00.000Z');
    await db.emailOutbox.update({ where: { orderId }, data: { nextAttemptAt: now } });

    const first = await dispatchPendingEmails(db, provider, { now });
    expect(first.failedTemporary).toBe(1);
    let row = await db.emailOutbox.findUniqueOrThrow({ where: { orderId } });
    expect(row.status).toBe('pending');
    expect(row.attempts).toBe(1);
    expect(row.nextAttemptAt.getTime()).toBeGreaterThan(now.getTime());

    const second = await dispatchPendingEmails(db, provider, { now: row.nextAttemptAt });
    expect(second.sent).toBe(1);
    row = await db.emailOutbox.findUniqueOrThrow({ where: { orderId } });
    expect(row.status).toBe('sent');

    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.paymentStatus).toBe('paid');
  });

  it('marks permanent failure after max attempts', async () => {
    const orderId = await paidOrderWithOutbox('email-perm');
    const provider = createSimulatedEmailProvider({ failTimes: EMAIL_MAX_ATTEMPTS });
    let now = new Date('2026-12-06T15:00:00.000Z');

    for (let i = 0; i < EMAIL_MAX_ATTEMPTS; i += 1) {
      await db.emailOutbox.update({
        where: { orderId },
        data: { nextAttemptAt: now },
      });
      await dispatchPendingEmails(db, provider, { now });
      now = new Date(now.getTime() + 3_600_000);
    }

    const row = await db.emailOutbox.findUniqueOrThrow({ where: { orderId } });
    expect(row.status).toBe('failed');
    expect(row.attempts).toBe(EMAIL_MAX_ATTEMPTS);

    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.paymentStatus).toBe('paid');
  });
});
