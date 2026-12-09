import type { Queryable } from '../ports/database';
import { rowsOf } from './rows';

// Transactional outbox for confirmation emails (D-11). PostgreSQL is the queue: no broker.

export type ClaimedEmailRow = {
  id: string;
  orderId: string;
  toAddress: string;
  subject: string;
  bodyText: string;
  attempts: number;
};

export async function insertEmailOutbox(
  db: Queryable,
  row: {
    orderId: string;
    toAddress: string;
    subject: string;
    bodyText: string;
    nextAttemptAt: Date;
    now: Date;
  },
): Promise<void> {
  await db.query(
    `INSERT INTO "EmailOutbox"
       ("orderId", "toAddress", subject, "bodyText", status, attempts, "nextAttemptAt", "updatedAt")
     VALUES ($1, $2, $3, $4, 'pending', 0, $5, $6)`,
    [row.orderId, row.toAddress, row.subject, row.bodyText, row.nextAttemptAt, row.now],
  );
}

/**
 * Claims due rows for one worker pass. SKIP LOCKED lets concurrent workers take different rows.
 * Pushing nextAttemptAt to `leaseUntil` removes the row from the due set when the statement ends;
 * the row lock alone is not enough, because the status stays `pending` after the lock is released.
 */
export function claimDueEmails(
  db: Queryable,
  input: { now: Date; leaseUntil: Date; limit: number },
): Promise<ClaimedEmailRow[]> {
  return rowsOf<ClaimedEmailRow>(
    db,
    `UPDATE "EmailOutbox" AS e
        SET "updatedAt" = $1, "nextAttemptAt" = $2
       FROM (
         SELECT id
           FROM "EmailOutbox"
          WHERE status = 'pending' AND "nextAttemptAt" <= $1
          ORDER BY "nextAttemptAt" ASC
          LIMIT $3
          FOR UPDATE SKIP LOCKED
       ) AS claim
      WHERE e.id = claim.id
      RETURNING e.id, e."orderId", e."toAddress", e.subject, e."bodyText", e.attempts`,
    [input.now, input.leaseUntil, input.limit],
  );
}

export async function markEmailSent(db: Queryable, id: string, now: Date): Promise<void> {
  await db.query(
    `UPDATE "EmailOutbox" SET status = 'sent', "lastError" = NULL, "updatedAt" = $2 WHERE id = $1`,
    [id, now],
  );
}

export async function markEmailForRetry(
  db: Queryable,
  id: string,
  input: { attempts: number; nextAttemptAt: Date; lastError: string; now: Date },
): Promise<void> {
  await db.query(
    `UPDATE "EmailOutbox"
        SET status = 'pending', attempts = $2, "nextAttemptAt" = $3, "lastError" = $4, "updatedAt" = $5
      WHERE id = $1`,
    [id, input.attempts, input.nextAttemptAt, input.lastError, input.now],
  );
}

export async function markEmailFailed(
  db: Queryable,
  id: string,
  input: { attempts: number; lastError: string; now: Date },
): Promise<void> {
  await db.query(
    `UPDATE "EmailOutbox"
        SET status = 'failed', attempts = $2, "lastError" = $3, "updatedAt" = $4
      WHERE id = $1`,
    [id, input.attempts, input.lastError, input.now],
  );
}
