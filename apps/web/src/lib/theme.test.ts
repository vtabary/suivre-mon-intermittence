import { afterEach, beforeEach, expect, it } from 'vitest';
import { setThemePreference, startTheme } from './theme.ts';

const bar = document.createElement('meta');
bar.name = 'theme-color';

beforeEach(() => {
  document.head.append(bar);
});

afterEach(() => {
  setThemePreference('system');
  bar.remove();
});

it('gives the color of the page to the title bar of the installed application', () => {
  startTheme();
  expect(bar.content).toBe('#f9fcfc');
  setThemePreference('dark');
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  expect(bar.content).toBe('#08161b');
});

it('follows a choice made in another tab', () => {
  startTheme();
  localStorage.setItem('smi-theme', 'dark');
  window.dispatchEvent(new StorageEvent('storage', { key: 'smi-theme' }));
  expect(bar.content).toBe('#08161b');
});
