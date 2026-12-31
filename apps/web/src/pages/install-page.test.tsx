import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Its header needs a session and a router, which have their own tests.
vi.mock('@/layout/page', () => ({ Page: ({ children }: { children: ReactNode }) => children }));

const phone = 'Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0.0.0 Mobile Safari/537.36';
const computer = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0.0.0 Safari/537.36';

/** Starts from a page that has just been opened, as the state lasts as long as the page. */
async function open({ secure = true, standalone = false, userAgent = phone } = {}) {
  vi.stubGlobal('isSecureContext', secure);
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  vi.stubGlobal('matchMedia', (media: string) =>
    Object.assign(new EventTarget(), {
      media,
      matches: standalone && media === '(display-mode: standalone)',
    }),
  );
  const { watchInstall, useInstallOffer } = await import('@/lib/install');
  const { InstallPage } = await import('@/pages/install-page');
  const Offer = () => (useInstallOffer() ? <p>Offered in the menu</p> : null);
  watchInstall();
  render(
    <>
      <Offer />
      <InstallPage />
    </>,
  );
}

const isOffered = () => screen.queryByText('Offered in the menu') !== null;

function offerInstall() {
  const prompt = vi.fn(() => Promise.resolve());
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
}

beforeEach(() => {
  vi.resetModules();
});

describe('installation of the application', () => {
  it('explains how to install it from the menu of the browser', async () => {
    await open();
    expect(isOffered()).toBe(true);
    expect(screen.getByText(/bouton de partage/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('installs it with a button when the browser allows it, then confirms it', async () => {
    await open();
    const { event, prompt } = offerInstall();
    expect(event.defaultPrevented).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Installer' }));
    expect(prompt).toHaveBeenCalledOnce();
    // The same event cannot be used again.
    expect(screen.queryByRole('button')).toBeNull();
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(screen.getByRole('status').textContent).toContain('Application installée');
    expect(isOffered()).toBe(false);
  });

  it('explains that HTTPS is required', async () => {
    await open({ secure: false });
    expect(screen.getByText(/exigent le HTTPS/)).toBeTruthy();
  });

  it('is not offered in the installed application', async () => {
    await open({ standalone: true });
    expect(isOffered()).toBe(false);
  });

  it('is not offered on a computer', async () => {
    await open({ userAgent: computer });
    expect(isOffered()).toBe(false);
  });
});
