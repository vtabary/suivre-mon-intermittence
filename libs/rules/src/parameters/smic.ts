import { valueOn } from './dated.ts';

/**
 * Gross hourly minimum wage, in cents, outside Mayotte.
 *
 * Sources: "Paramètres utiles" of Unédic for January and July 2026, then decree 2026-1082 of
 * 25 November 2026. https://www.service-public.gouv.fr/particuliers/vosdroits/F2300
 */
export const hourlySmicOn = (date: string) =>
  valueOn(
    [
      { from: '2024-11-01', value: 1188 },
      { from: '2026-01-01', value: 1202 },
      { from: '2026-06-01', value: 1231 },
      { from: '2026-12-01', value: 1251 },
    ],
    date,
  );
