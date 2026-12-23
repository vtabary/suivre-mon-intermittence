import { linkPaths, type EmailStatus } from '@smi/schemas';
import { AttemptLimiter } from '../auth/attempt-limiter.ts';
import type { EmailConfirmations } from '../auth/email-confirmations.ts';
import type { PasswordResets } from '../auth/password-resets.ts';
import type { UserRepository } from '../repositories/users.ts';
import type { EmailConfig } from './email-config.ts';
import { Mailer } from './mailer.ts';
import {
  confirmationMessage,
  invitationMessage,
  passwordChangedMessage,
  passwordResetMessage,
  testMessage,
} from './messages.ts';

/** Shorter than the link of the administrator, which takes longer to hand over. */
export const emailedPasswordResetLifetime = 60 * 60 * 1000;

/** Messages of the application. Without a configured server, there is no instance of this class. */
export class Emails {
  readonly #config: EmailConfig;
  readonly #mailer: Mailer;
  readonly #users: UserRepository;
  readonly #passwordResets: PasswordResets;
  readonly #confirmations: EmailConfirmations;
  // A stranger must not be able to fill the mailbox of someone else.
  readonly #resetsPerAccount = new AttemptLimiter(3, 60 * 60 * 1000);

  constructor(
    config: EmailConfig,
    users: UserRepository,
    passwordResets: PasswordResets,
    confirmations: EmailConfirmations,
    logError: (message: string) => void,
  ) {
    this.#config = config;
    this.#mailer = new Mailer(config, logError);
    this.#users = users;
    this.#passwordResets = passwordResets;
    this.#confirmations = confirmations;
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

  async sendConfirmation(user: { id: string; email: string }): Promise<boolean> {
    const token = await this.#confirmations.create(user);
    const link = this.#link(linkPaths.emailConfirmation, token);
    return this.#mailer.send(user.email, confirmationMessage(link));
  }

  /** Asks the holder of a new account to confirm its address, unless the invitation did. */
  welcome(user: { id: string; email: string; emailConfirmed: boolean }): void {
    if (user.emailConfirmed) return;
    this.#mailer.inBackground(() => this.sendConfirmation(user));
  }

  /**
   * Sends a link if a confirmed address asks for it. The caller learns nothing, not even that
   * nothing is sent.
   */
  requestPasswordReset(email: string): void {
    this.#mailer.inBackground(async () => {
      const user = this.#users.findByEmail(email);
      if (!user?.emailVerified || user.banned) return;
      if (this.#resetsPerAccount.record(user.id) > 0) return;
      const { token } = await this.#passwordResets.create(user.id, emailedPasswordResetLifetime);
      const link = this.#link(linkPaths.passwordReset, token);
      await this.#mailer.send(user.email, passwordResetMessage(link));
    });
  }

  /** Warns the holder of the account. An address that is not confirmed can be a stranger's. */
  alertPasswordChange(user: { email: string; emailVerified: boolean }): void {
    if (!user.emailVerified) return;
    const message = passwordChangedMessage(this.#config.publicUrl);
    this.#mailer.inBackground(() => this.#mailer.send(user.email, message));
  }

  /** Waits for the messages that are being sent. */
  close(): Promise<void> {
    return this.#mailer.close();
  }
}
