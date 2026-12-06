/** Delays after the 1st..5th failed attempt (A-15). Index = attempts - 1. */
export const EMAIL_BACKOFF_MS = [
  10_000, // 10s
  30_000, // 30s
  120_000, // 2min
  600_000, // 10min
  1_800_000, // 30min
] as const;

export const EMAIL_MAX_ATTEMPTS = 5;

export function nextEmailAttemptAt(attemptsAfterFailure: number, now: Date): Date | null {
  if (attemptsAfterFailure >= EMAIL_MAX_ATTEMPTS) return null;
  const delay = EMAIL_BACKOFF_MS[attemptsAfterFailure - 1] ?? EMAIL_BACKOFF_MS.at(-1)!;
  return new Date(now.getTime() + delay);
}
