import type { EmailProvider } from '../ports/email-provider';

/**
 * Adapter for local demos: logs each email. The first `failTimes` sends of each email fail on
 * purpose, so outbox retries can be demonstrated. The count lives in memory and restarts with
 * the process; that is enough for a demo.
 */
export function createSimulatedEmailProvider(
  options: {
    failTimes?: number;
    log?: (line: string) => void;
  } = {},
): EmailProvider {
  const failTimes = options.failTimes ?? 0;
  const log = options.log ?? ((line: string) => console.log(line));
  const failures = new Map<string, number>();

  return {
    async send(email) {
      // The subject carries the order id, so recipient + subject identifies one email.
      const key = `${email.toAddress}|${email.subject}`;
      const failed = failures.get(key) ?? 0;
      if (failed < failTimes) {
        failures.set(key, failed + 1);
        throw new Error(`Simulated email failure (${failed + 1} of ${failTimes})`);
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
