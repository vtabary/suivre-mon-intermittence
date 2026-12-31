import type { BetterAuthPlugin } from 'better-auth';
import { captcha } from 'better-auth/plugins/captcha';
import type { SettingsRepository } from '../repositories/settings.ts';

/** Keys given by Cloudflare. */
export interface TurnstileConfig {
  /** Public: the browsers need it. */
  siteKey: string;
  secretKey: string;
}

/** Where the script and the frame of Turnstile come from. */
export const turnstileOrigin = 'https://challenges.cloudflare.com';

/**
 * Has Cloudflare check the public forms, only while the administrator wants a captcha. Does nothing
 * without the keys.
 */
export function turnstileCheck(config: TurnstileConfig | undefined, settings: SettingsRepository) {
  // By default, the library protects the same routes as `hasCaptcha` in `routes/auth.ts`.
  const plugin = captcha({
    provider: 'cloudflare-turnstile',
    secretKey: config?.secretKey ?? '',
  });
  return {
    ...plugin,
    onRequest: async (request, ctx) =>
      config && (await settings.read()).captcha ? plugin.onRequest(request, ctx) : undefined,
  } satisfies BetterAuthPlugin;
}
