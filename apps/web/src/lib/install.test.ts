import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from './install.ts';

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

function setServiceWorker(register: () => Promise<unknown>) {
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { register } });
}

describe('registerServiceWorker', () => {
  it('does nothing in a browser without service workers, as without HTTPS', () => {
    expect(registerServiceWorker).not.toThrow();
  });

  it('registers it for the whole application', () => {
    const register = vi.fn(() => Promise.resolve());
    setServiceWorker(register);
    registerServiceWorker();
    expect(register).toHaveBeenCalledWith('/service-worker.js');
  });

  it('survives a refusal', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    setServiceWorker(() => Promise.reject(new Error('Refused')));
    registerServiceWorker();
    await vi.waitFor(() => {
      expect(warn).toHaveBeenCalledOnce();
    });
  });
});
