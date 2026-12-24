import { isIP } from 'node:net';

/** Address of the application, to which browsers attach the passkeys. */
export interface PasskeyConfig {
  domain: string;
  origin: string;
}

/**
 * Tells where passkeys work. Browsers only accept them over HTTPS and with a domain name, except on
 * the local machine. Returns undefined when the public address does not allow them.
 */
export function readPasskeys(publicUrl: string | undefined): PasskeyConfig | undefined {
  const url = publicUrl === undefined ? null : URL.parse(publicUrl);
  if (!url) return undefined;
  const { hostname, origin, protocol } = url;
  if (hostname !== 'localhost') {
    if (protocol !== 'https:' || isIP(hostname.replace(/^\[|\]$/g, '')) !== 0) return undefined;
  }
  return { domain: hostname, origin };
}
