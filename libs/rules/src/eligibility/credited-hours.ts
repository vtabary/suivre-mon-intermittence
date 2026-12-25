/** Hours required over the reference period to open rights (annexes 8 and 10). */
export const REQUIRED_HOURS = 507;

/** Hours credited for an annexe 10 cachet paid by the day. */
export const DAILY_CACHET_HOURS = 12;

/** Annexes whose work counts towards the required hours. */
export type Annexe = 8 | 10;

/**
 * A cachet is an engagement, not a unit of time: it is either paid by the day, which credits a
 * flat number of hours, or declared with its actual number of hours.
 * Annexe 8 work is always declared in hours.
 */
export type Cachet =
  { annexe: 10; basis: 'day' } | { annexe: Annexe; basis: 'hours'; hours: number };

/** Hours credited for one cachet, before any monthly cap. */
export function creditedHours(cachet: Cachet): number {
  return cachet.basis === 'day' ? DAILY_CACHET_HOURS : cachet.hours;
}
