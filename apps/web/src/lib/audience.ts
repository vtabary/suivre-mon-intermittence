import type { SignInOptions } from '@smi/schemas';
import type { QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import type { createBrowserRouter } from 'react-router';
import { signInOptionsQuery } from '@/lib/session';

type Router = Pick<ReturnType<typeof createBrowserRouter>, 'state' | 'subscribe'>;
type Matomo = NonNullable<SignInOptions['matomo']>;

const storageKey = 'smi-audience';
const refusal = 'refused';
const listeners = new Set<() => void>();

/** Used when the browser blocks the storage: the choice then lasts until the page is closed. */
let refusedHere = false;

/** Tells whether the browser itself asks websites not to follow its user. */
export function browserRefusesAudience(): boolean {
  return (
    navigator.doNotTrack === '1' ||
    ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl === true)
  );
}

function isRefused(): boolean {
  try {
    return refusedHere || localStorage.getItem(storageKey) === refusal;
  } catch {
    return refusedHere;
  }
}

/** Remembers on this device whether its visits can be counted. */
export function setAudienceAllowed(allowed: boolean): void {
  refusedHere = !allowed;
  try {
    if (allowed) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, refusal);
  } catch {
    // See `refusedHere`.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Tells whether the user lets this device be counted. */
export const useAudienceAllowed = () => useSyncExternalStore(subscribe, () => !isRefused());

/**
 * Address of a page as the routes declare it, such as `/contrats/:id`. Unlike the real one, it never
 * has an identifier, a search or the secret of a link.
 */
export function pagePattern(matches: Router['state']['matches']): string {
  return matches.reduce((base, { route: { path } }) => {
    if (path === undefined) return base;
    return path.startsWith('/') ? path : `${base.replace(/\/$/, '')}/${path}`;
  }, '/');
}

/**
 * Sends a page view with the HTTP API of Matomo. Its script is not used: nothing from another
 * website runs next to the data of the user, and no cookie is written or sent.
 */
function sendPageView({ endpoint, siteId }: Matomo, pattern: string): void {
  const body = new URLSearchParams({
    idsite: String(siteId),
    rec: '1',
    apiv: '1',
    send_image: '0',
    url: `${window.location.origin}${pattern}`,
    rand: String(Math.random()),
  });
  fetch(endpoint, {
    method: 'POST',
    body,
    mode: 'no-cors',
    credentials: 'omit',
    keepalive: true,
  }).catch(() => {
    // Matomo is down or blocked: the application works the same.
  });
}

/** Counts the pages opened, only on an instance where Matomo is configured. */
export async function startAudience(router: Router, client: QueryClient): Promise<void> {
  const options = await client.query(signInOptionsQuery).catch(() => undefined);
  const matomo = options?.matomo;
  if (!matomo) return;
  let counted: string | undefined;
  const count = ({ location: { pathname }, matches }: Router['state']) => {
    // A filter or a search changes the address, but not the page.
    if (pathname === counted) return;
    counted = pathname;
    if (!isRefused() && !browserRefusesAudience()) sendPageView(matomo, pagePattern(matches));
  };
  count(router.state);
  router.subscribe(count);
}
