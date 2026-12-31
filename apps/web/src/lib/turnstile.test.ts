import { afterEach, expect, it, vi } from 'vitest';
import { askTurnstile } from '@/lib/turnstile';

type Options = Record<string, (value?: string) => void>;

afterEach(() => {
  delete window.turnstile;
  document.head.replaceChildren();
});

const loadScript = async (event: 'load' | 'error') => {
  const script = await vi.waitUntil(() => document.head.querySelector('script'));
  script.dispatchEvent(new Event(event));
};

function install(answer: (options: Options) => void) {
  const remove = vi.fn();
  window.turnstile = {
    render: (_container, options) => {
      setTimeout(() => {
        answer(options as Options);
      });
      return 'widget';
    },
    remove,
  };
  return remove;
}

it('loads the script of Cloudflare, then returns the token', async () => {
  const token = askTurnstile('site-key');
  const remove = install((options) => options['callback']?.('token'));
  await loadScript('load');
  expect(await token).toBe('token');
  expect(remove).toHaveBeenCalledWith('widget');
  expect(document.body.childElementCount).toBe(0);
});

it.each(['error-callback', 'unsupported-callback'])('reports a failure with %s', async (name) => {
  install((options) => options[name]?.());
  await expect(askTurnstile('site-key')).rejects.toThrow('CAPTCHA_UNAVAILABLE');
});

it.each(['load', 'error'] as const)('reports a script that is blocked (%s)', async (event) => {
  const token = askTurnstile('site-key');
  const refused = expect(token).rejects.toThrow('CAPTCHA_UNAVAILABLE');
  await loadScript(event);
  await refused;
});
