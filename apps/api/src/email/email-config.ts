import type { smtpSecurities } from '@smi/schemas';

export type SmtpSecurity = (typeof smtpSecurities)[number];

/** Server that sends the e-mails of the instance. */
export interface EmailConfig {
  host: string;
  port: number;
  /** `tls` from the first byte, `starttls` required after connecting, or `none` at all. */
  security: SmtpSecurity;
  credentials: { user: string; password: string } | undefined;
  /** Address of the sender. */
  from: string;
  /**
   * Origin of the links. Always the configured one: a visitor chooses the `Host` header of their
   * request, and could otherwise receive the token of someone else.
   */
  publicUrl: string;
}

export const defaultSmtpPorts: Record<SmtpSecurity, number> = { tls: 465, starttls: 587, none: 25 };
