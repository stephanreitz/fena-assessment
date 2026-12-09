import { EMAIL_MAX_ATTEMPTS, nextEmailAttemptAt } from '../domain/email-backoff';
import type { Database } from '../ports/database';
import type { EmailProvider } from '../ports/email-provider';
import {
  claimDueEmails,
  markEmailFailed,
  markEmailForRetry,
  markEmailSent,
} from '../persistence/outbox';

export type DispatchPassResult = {
  claimed: number;
  sent: number;
  failedTemporary: number;
  failedPermanent: number;
};

const CLAIM_LEASE_MS = 15 * 60_000;

/** Process due confirmation emails (D-11, A-15). Payment state is never touched. */
export async function dispatchPendingEmails(
  db: Database,
  provider: EmailProvider,
  options: { now?: Date; limit?: number } = {},
): Promise<DispatchPassResult> {
  const now = options.now ?? new Date();
  const claimed = await claimDueEmails(db, {
    now,
    leaseUntil: new Date(now.getTime() + CLAIM_LEASE_MS),
    limit: options.limit ?? 20,
  });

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
      await markEmailSent(db, row.id, now);
      sent += 1;
    } catch (error) {
      const lastError = error instanceof Error ? error.message : String(error);
      const attempts = row.attempts + 1;
      if (attempts >= EMAIL_MAX_ATTEMPTS) {
        await markEmailFailed(db, row.id, { attempts, lastError, now });
        failedPermanent += 1;
      } else {
        const nextAttemptAt = nextEmailAttemptAt(attempts, now)!;
        await markEmailForRetry(db, row.id, { attempts, nextAttemptAt, lastError, now });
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
