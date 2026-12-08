export type OutboundEmail = {
  toAddress: string;
  subject: string;
  bodyText: string;
  /** Attempts already recorded on the outbox row before this send. */
  attempts: number;
};

export type EmailProvider = {
  send(email: OutboundEmail): Promise<void>;
};

/**
 * Logs emails. Fails while `attempts < failTimes` so retries can be demonstrated (D-11).
 */
export function createSimulatedEmailProvider(options: {
  failTimes?: number;
  log?: (line: string) => void;
} = {}): EmailProvider {
  const failTimes = options.failTimes ?? 0;
  const log = options.log ?? ((line: string) => console.log(line));

  return {
    async send(email) {
      if (email.attempts < failTimes) {
        throw new Error(
          `Simulated email failure (attempt ${email.attempts + 1}, failTimes=${failTimes})`,
        );
      }
      log(
        [
          `[email] to=${email.toAddress} subject=${JSON.stringify(email.subject)} bodyChars=${email.bodyText.length}`,
          email.bodyText,
        ].join('\n'),
      );
    },
  };
}
