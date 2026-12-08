import type { Db } from './db';
import { EMAIL_MAX_ATTEMPTS, nextEmailAttemptAt } from './email-backoff';
import type { EmailProvider } from './email-provider';

export type DispatchPassResult = {
  claimed: number;
  sent: number;
  failedTemporary: number;
  failedPermanent: number;
};

type ClaimedRow = {
  id: string;
  orderId: string;
  toAddress: string;
  subject: string;
  bodyText: string;
  attempts: number;
};

async function claimDueEmails(db: Db, now: Date, limit: number): Promise<ClaimedRow[]> {
  // Concurrent workers: SKIP LOCKED + push nextAttemptAt forward so the row
  // leaves the due set when the statement ends (row lock alone is not enough —
  // status stayed `pending` and a second worker could claim the same row).
  const leaseUntil = new Date(now.getTime() + 15 * 60_000);
  return db.$queryRaw<ClaimedRow[]>`
    UPDATE "EmailOutbox" AS e
    SET "updatedAt" = ${now},
        "nextAttemptAt" = ${leaseUntil}
    FROM (
      SELECT id
      FROM "EmailOutbox"
      WHERE status = 'pending'
        AND "nextAttemptAt" <= ${now}
      ORDER BY "nextAttemptAt" ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    ) AS claim
    WHERE e.id = claim.id
    RETURNING e.id, e."orderId", e."toAddress", e.subject, e."bodyText", e.attempts
  `;
}

/** Process due confirmation emails (D-11, A-15). Payment state is never touched. */
export async function dispatchPendingEmails(
  db: Db,
  provider: EmailProvider,
  options: { now?: Date; limit?: number } = {},
): Promise<DispatchPassResult> {
  const now = options.now ?? new Date();
  const claimed = await claimDueEmails(db, now, options.limit ?? 20);

  let sent = 0;
  let failedTemporary = 0;
  let failedPermanent = 0;

  for (const row of claimed) {
    try {
      await provider.send({
        toAddress: row.toAddress,
        subject: row.subject,
        bodyText: row.bodyText,
        attempts: row.attempts,
      });
      await db.emailOutbox.update({
        where: { id: row.id },
        data: { status: 'sent', lastError: null, updatedAt: now },
      });
      sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const attempts = row.attempts + 1;
      if (attempts >= EMAIL_MAX_ATTEMPTS) {
        await db.emailOutbox.update({
          where: { id: row.id },
          data: {
            status: 'failed',
            attempts,
            lastError: message,
            updatedAt: now,
          },
        });
        failedPermanent += 1;
      } else {
        const nextAttemptAt = nextEmailAttemptAt(attempts, now)!;
        await db.emailOutbox.update({
          where: { id: row.id },
          data: {
            status: 'pending',
            attempts,
            nextAttemptAt,
            lastError: message,
            updatedAt: now,
          },
        });
        failedTemporary += 1;
      }
    }
  }

  return {
    claimed: claimed.length,
    sent,
    failedTemporary,
    failedPermanent,
  };
}
