import { linkPaths, type EmailStatus } from '@smi/schemas';
import { AttemptLimiter } from '../auth/attempt-limiter.ts';
import type { EmailConfig } from './email-config.ts';
import { Mailer } from './mailer.ts';
import {
  confirmationMessage,
  emailChangedMessage,
  emailChangeMessage,
  invitationMessage,
  passwordChangedMessage,
  passwordResetMessage,
  testMessage,
} from './messages.ts';

/** Shorter than the link of the administrator, which takes longer to hand over. */
export const emailedPasswordResetLifetime = 60 * 60 * 1000;
export const emailConfirmationLifetime = 24 * 60 * 60 * 1000;

interface Recipient {
  email: string;
  emailVerified: boolean;
  banned?: boolean;
}

/** Messages of the application. Without a configured server, there is no instance of this class. */
export class Emails {
  readonly #config: EmailConfig;
  readonly #mailer: Mailer;
  // A stranger must not be able to fill the mailbox of someone else.
  readonly #resetsPerAccount = new AttemptLimiter(3, 60 * 60 * 1000);

  constructor(config: EmailConfig, logError: (message: string) => void) {
    this.#config = config;
    this.#mailer = new Mailer(config, logError);
  }

  #link(path: string, token: string): string {
    return `${this.#config.publicUrl}${path}#${token}`;
  }

  /** Describes the server to the administrator, without the password. */
  get status(): NonNullable<EmailStatus> {
    const { host, port, security, credentials, from, publicUrl } = this.#config;
    return { host, port, security, user: credentials?.user ?? null, from, publicUrl };
  }

  sendTest(to: string): Promise<boolean> {
    return this.#mailer.send(to, testMessage());
  }

  sendInvitation(to: string, token: string, expiresAt: Date): Promise<boolean> {
    const link = this.#link(linkPaths.invitation, token);
    return this.#mailer.send(to, invitationMessage(link, expiresAt));
  }

  sendConfirmation(to: string, token: string): Promise<boolean> {
    const link = this.#link(linkPaths.emailConfirmation, token);
    return this.#mailer.send(to, confirmationMessage(link));
  }

  /** Sends a link that replaces the address of an account by the one that receives it. */
  sendEmailChange(to: string, token: string): Promise<boolean> {
    const link = this.#link(linkPaths.emailConfirmation, token);
    return this.#mailer.send(to, emailChangeMessage(link));
  }

  /** Sends a link if the address is confirmed. The person who asks is told nothing. */
  async sendPasswordReset(user: Recipient, token: string): Promise<void> {
    if (!user.emailVerified || user.banned) return;
    if (this.#resetsPerAccount.record(user.email) > 0) return;
    const link = this.#link(linkPaths.passwordReset, token);
    await this.#mailer.send(user.email, passwordResetMessage(link));
  }

  /** Warns the holder of the account. An address that is not confirmed can be a stranger's. */
  alertPasswordChange({ email, emailVerified }: Recipient): void {
    if (!emailVerified) return;
    void this.#mailer.send(email, passwordChangedMessage(this.#config.publicUrl));
  }

  /** Warns the previous address, for the same reason and with the same exception. */
  alertEmailChange({ email, emailVerified }: Recipient): void {
    if (!emailVerified) return;
    void this.#mailer.send(email, emailChangedMessage(this.#config.publicUrl));
  }

  /** Waits for the messages that are being sent. */
  close(): Promise<void> {
    return this.#mailer.close();
  }
}
