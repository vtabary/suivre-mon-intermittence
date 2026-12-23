import { setImmediate } from 'node:timers/promises';
import { createTransport, type Transporter } from 'nodemailer';
import type { EmailConfig } from './email-config.ts';

export interface Message {
  subject: string;
  /** Plain text only: it is enough for a link, and shows where the link goes. */
  text: string;
  /** Allows logging the answer of the server, which helps to find out why it refuses. */
  hasNoSecret?: boolean;
}

const senderName = 'Suivre mon intermittence';

/** Longest wait for each step of the exchange with the server. */
const stepTimeout = 8000;

/**
 * Describes a failure for the logs. The answer of the server is left out unless asked for: some
 * of them quote the content of the message that they refuse, therefore its link.
 */
function describeFailure(error: unknown, withAnswer = false): string {
  if (!(error instanceof Error)) return 'unknown error';
  const { code, command, responseCode, response } = error as Error & Record<string, unknown>;
  if (response === undefined || withAnswer) return error.message;
  return [code, command, responseCode].map(String).join(' ');
}

/** Sends messages through the configured server. */
export class Mailer {
  readonly #transport: Transporter;
  readonly #from: string;
  readonly #logError: (message: string) => void;
  readonly #pending = new Set<Promise<void>>();

  constructor(config: EmailConfig, logError: (message: string) => void) {
    const { host, port, security, credentials, from } = config;
    this.#from = from;
    this.#logError = logError;
    this.#transport = createTransport({
      host,
      port,
      secure: security === 'tls',
      requireTLS: security === 'starttls',
      ignoreTLS: security === 'none',
      ...(credentials && { auth: { user: credentials.user, pass: credentials.password } }),
      dnsTimeout: stepTimeout,
      connectionTimeout: stepTimeout,
      greetingTimeout: stepTimeout,
      socketTimeout: stepTimeout,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }

  /** Returns false when the server did not accept the message. The reason is in the logs. */
  async send(to: string, { subject, text, hasNoSecret }: Message): Promise<boolean> {
    try {
      await this.#transport.sendMail({
        from: { name: senderName, address: this.#from },
        to: { name: '', address: to },
        subject,
        text,
        // Prevents the automatic replies of absent people.
        headers: { 'Auto-Submitted': 'auto-generated' },
      });
      return true;
    } catch (error) {
      this.#logError(`An e-mail could not be sent: ${describeFailure(error, hasNoSecret)}`);
      return false;
    }
  }

  /**
   * Runs a task after the current request is answered: the time it takes reveals nothing, and a
   * server that is down delays nobody.
   */
  inBackground(task: () => Promise<unknown>): void {
    const run = async () => {
      await setImmediate();
      try {
        await task();
      } catch (error) {
        this.#logError(`An e-mail could not be prepared: ${describeFailure(error)}`);
      }
    };
    const running = run().finally(() => this.#pending.delete(running));
    this.#pending.add(running);
  }

  /** Waits for the messages that are being sent. */
  async close(): Promise<void> {
    await Promise.all(this.#pending);
    this.#transport.close();
  }
}
