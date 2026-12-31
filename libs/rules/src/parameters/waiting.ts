/*
 * Days without allowance at the start of the rights.
 *
 * Sources: France Travail guide, pages 12 to 15, and Unédic circular 2018-04, sheet 1, 2.8.
 */

/** "Délai d'attente". It cannot exceed this over twelve months, whatever the rights opened. */
export const WAITING_PERIOD_DAYS = 7;

/** Days of paid leave earned by each group of days of work: the "franchise congés payés". */
export const PAID_LEAVE = {
  earnedDays: 2.5,
  workedDays: 24,
  maxDays: 30,
  /**
   * Days taken each month, up to a total and beyond it. At 24 days exactly, the guide says 2 and the
   * circular says 3: the guide is the most recent.
   */
  limit: 24,
  monthlyBelow: 2,
  monthlyAbove: 3,
};

/** Days taken off the result of the "franchise salaires". */
export const SALARY_WAITING_ALLOWANCE = 27;
/** Months over which it is spread, unless the rights last less. */
export const SALARY_WAITING_MONTHS = 8;
