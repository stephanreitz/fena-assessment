export type OutboundEmail = {
  toAddress: string;
  subject: string;
  bodyText: string;
  /** Attempts already recorded on the outbox row before this send. */
  attempts: number;
};

/** Port for the email provider. The simulated adapter logs; a real provider would call its API here. */
export type EmailProvider = {
  send(email: OutboundEmail): Promise<void>;
};
