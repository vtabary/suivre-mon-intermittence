/*
 * "Droit d'option": giving up rights of the general scheme for those of annexes 8 and 10.
 *
 * Sources: article 26, paragraph 2, of annexes VIII and X, and
 * https://www.francetravail.fr/spectacle/spectacle--intermittents/spectacle-droit-d-option.html
 */

/** Gross daily allowance, in cents, up to which the amounts are not compared. */
export const OPTION_LOW_ALLOWANCE_CENTS = 2000;

/** The new rights must be worth this many times what is left of the others: 30 % more. */
export const OPTION_GAIN = 1.3;

/** Share of the gross wages of a month that is taken off its allowance (same circular, sheet 7). */
export const GENERAL_WAGE_SHARE = 0.7;

/**
 * Allowances paid for a whole month in the general scheme, whatever its length (Unédic circular
 * 2025-03).
 */
export const GENERAL_MONTH_DAYS = 30;

/** Days of the new rights, before those without allowance are taken off. */
export const OPTION_RIGHTS_DAYS = 365;
