import type { CivilDate } from '@smi/schemas';

/**
 * Current day where it starts first, at UTC+14. The server does not know the time zone of the
 * person: this accepts "today" from any of them, and the interface applies the exact day.
 */
export const latestToday = (): CivilDate =>
  new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
