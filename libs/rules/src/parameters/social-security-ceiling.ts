import { valueOn } from './dated.ts';

/** Last year whose ceiling is published. After it, the last one known applies. */
export const LAST_KNOWN_YEAR = 2027;

/**
 * Yearly ceiling of the social security, in cents.
 *
 * Source for 2027: order of 18 November 2026.
 * https://www.urssaf.fr/accueil/outils-documentation/taux-baremes/plafonds-securite-sociale.html
 */
export const yearlyCeilingOn = (date: string) =>
  valueOn(
    [
      { from: '2024-01-01', value: 4_636_800 },
      { from: '2025-01-01', value: 4_710_000 },
      { from: '2026-01-01', value: 4_806_000 },
      { from: `${String(LAST_KNOWN_YEAR)}-01-01`, value: 4_890_000 },
    ],
    date,
  );

/** Yearly wages, in cents, on which the unemployment contributions are due: four ceilings. */
export const contributionCeilingOn = (date: string) => 4 * yearlyCeilingOn(date);
