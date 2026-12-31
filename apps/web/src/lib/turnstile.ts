import { ApiError } from '@/lib/api';

/** Part of the script of Cloudflare that is used here. */
interface Turnstile {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widget: string) => void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const failure = () => new ApiError('CAPTCHA_UNAVAILABLE');

/** Only loads the script when a form needs it: opening a page contacts nobody. */
function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(failure());
    };
    script.onerror = () => {
      // Lets the next attempt load it again.
      script.remove();
      reject(failure());
    };
    document.head.append(script);
  });
}

/** Asks Cloudflare whether the visitor is a person. It sometimes shows a box to tick. */
export async function askTurnstile(siteKey: string): Promise<string> {
  const turnstile = await loadTurnstile();
  const container = document.createElement('div');
  // The public pages have a single form.
  (document.querySelector('form') ?? document.body).append(container);
  let widget: string | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      widget = turnstile.render(container, {
        sitekey: siteKey,
        language: 'fr',
        size: 'flexible',
        appearance: 'interaction-only',
        retry: 'never',
        callback: resolve,
        'error-callback': () => {
          reject(failure());
          return true;
        },
        'unsupported-callback': () => {
          reject(failure());
        },
      });
    });
  } finally {
    if (widget !== undefined) turnstile.remove(widget);
    container.remove();
  }
}
