import { useSyncExternalStore } from 'react';

export const themePreferences = ['light', 'dark', 'system'] as const;

export type ThemePreference = (typeof themePreferences)[number];

const storageKey = 'smi-theme';
const systemDark = matchMedia('(prefers-color-scheme: dark)');
/** Background of the pages in `index.css`, for the title bar of the installed application. */
const barColors = { light: '#f9fcfc', dark: '#08161b' };
const listeners = new Set<() => void>();

export function isThemePreference(value: unknown): value is ThemePreference {
  return themePreferences.some((preference) => preference === value);
}

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(storageKey);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    // Storage can be blocked by the browser.
    return 'system';
  }
}

let current = readPreference();

function applyTheme(): void {
  const dark = current === 'dark' || (current === 'system' && systemDark.matches);
  document.documentElement.classList.toggle('dark', dark);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? barColors.dark : barColors.light);
}

function update(preference: ThemePreference): void {
  current = preference;
  applyTheme();
  for (const listener of listeners) listener();
}

/** Applies a theme immediately and remembers it on this device. */
export function setThemePreference(preference: ThemePreference): void {
  try {
    localStorage.setItem(storageKey, preference);
  } catch {
    // The choice still applies until the page is closed.
  }
  update(preference);
}

/** Applies the saved theme, then follows changes of the system and of the other tabs. */
export function startTheme(): void {
  applyTheme();
  systemDark.addEventListener('change', applyTheme);
  window.addEventListener('storage', (event) => {
    // The key is null when the whole storage is cleared.
    if (event.key === storageKey || event.key === null) update(readPreference());
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, () => current);
}

function subscribeToSystem(listener: () => void): () => void {
  systemDark.addEventListener('change', listener);
  return () => {
    systemDark.removeEventListener('change', listener);
  };
}

/** Tells whether the device itself is in dark mode. */
export const useSystemDark = () =>
  useSyncExternalStore(subscribeToSystem, () => systemDark.matches);
