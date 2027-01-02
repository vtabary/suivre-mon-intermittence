import { z } from 'zod';

/** Where the browsers send the pages opened. Nothing here is secret. */
export interface MatomoConfig {
  /** Address of `matomo.php`, the only one that the pages may contact. */
  endpoint: string;
  /** Number of the website in Matomo. */
  siteId: number;
}

/** Address of Matomo, with or without a path, turned into the one that receives the visits. */
export const matomoEndpointSchema = z
  .url({ protocol: /^https?$/ })
  // The address goes into the Content-Security-Policy, where these characters separate the rules.
  .refine((url) => !/[?#@;,\s']/.test(url), 'Must only have a host and a path')
  .transform((url) => new URL('matomo.php', url.endsWith('/') ? url : `${url}/`).href);
