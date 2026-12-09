import type { EmailProvider } from '../ports/email-provider';

/**
 * Adapter for local demos: logs each email. Fails while `attempts < failTimes`
 * so retries can be demonstrated (D-11).
 */
export function createSimulatedEmailProvider(
  options: {
    failTimes?: number;
    log?: (line: string) => void;
  } = {},
): EmailProvider {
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
