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

/** For 35 hours a week, in cents (Unédic circular 2018-04, sheet 1, 2.8.1.2). */
export const monthlySmicOn = (date: string) => Math.round((hourlySmicOn(date) * 35 * 52) / 12);

/** For 7 hours over 5 days out of 7, in cents. */
export const dailySmicOn = (date: string) => hourlySmicOn(date) * 5;
