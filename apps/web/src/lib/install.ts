import { useSyncExternalStore } from 'react';
import { isMobileDevice } from '@/lib/device';

export const installPath = '/installation';

/** Only sent by the browsers based on Chromium, when they can install the application. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

export type InstallState =
  /** The page is already in the window of the installed application. */
  | 'running'
  | 'installed'
  /** The browser can ask for a confirmation as soon as it is told to. */
  | 'ready'
  /** Browsers refuse to install an application served without HTTPS. */
  | 'insecure'
  /** The person has to use the menu of the browser. */
  | 'manual';

const standalone = matchMedia('(display-mode: standalone)');
const listeners = new Set<() => void>();
let promptEvent: InstallPromptEvent | undefined;
let isInstalled = false;

function update(event: InstallPromptEvent | undefined, installed: boolean): void {
  promptEvent = event;
  isInstalled = installed;
  for (const listener of listeners) listener();
}

/** Has to start with the application: the browser sends its event once, when the page opens. */
export function watchInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    // The menu of a phone offers it, rather than a banner over the page.
    event.preventDefault();
    update(event as InstallPromptEvent, false);
  });
  window.addEventListener('appinstalled', () => {
    update(undefined, true);
  });
}

/** Asks the browser to install the application. It then asks for a confirmation. */
export async function install(): Promise<void> {
  const event = promptEvent;
  if (!event) return;
  // An event can only be used once. The browser sends another one after a refusal.
  update(undefined, isInstalled);
  await event.prompt();
}

function readState(): InstallState {
  if (standalone.matches) return 'running';
  if (isInstalled) return 'installed';
  if (promptEvent) return 'ready';
  return window.isSecureContext ? 'manual' : 'insecure';
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  standalone.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    standalone.removeEventListener('change', listener);
  };
}

export const useInstallState = () => useSyncExternalStore(subscribe, readState);

/** Tells whether the menus lead to the installation: only on a phone or a tablet, until it is done. */
export function useInstallOffer(): boolean {
  const state = useInstallState();
  return isMobileDevice(navigator) && state !== 'running' && state !== 'installed';
}

/** Prepares the page shown without a network. Not available without HTTPS. */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/service-worker.js').catch((error: unknown) => {
    // The application works without it.
    console.warn('The service worker could not be registered', error);
  });
}
