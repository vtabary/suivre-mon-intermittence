import type { AllowanceEstimate } from '@smi/rules';
import { describe, expect, it } from 'vitest';
import { describeMonths, describeNotified, describeWaiting } from './waiting';

const days = (...months: number[]) => ({
  total: months.reduce((sum, count) => sum + count, 0),
  months,
});

describe('describeMonths', () => {
  it.each([
    [[], undefined],
    [[1], '1 jour le premier mois'],
    [[2, 1], '2 jours le premier mois, puis 1 jour le mois suivant'],
    [[4, 4, 4], '4 jours par mois pendant 3 mois'],
    [[6, 6, 6, 6, 6, 2], '6 jours par mois pendant 5 mois, puis 2 jours le mois suivant'],
  ])('sums up %j', (months, expected) => {
    expect(describeMonths(days(...months))).toBe(expected);
  });
});

describe('describeWaiting', () => {
  const sumUp = (paidLeave: number[], salary: number[], isWaitingPeriodSure: boolean) =>
    describeWaiting({
      isWaitingPeriodSure,
      waiting: { paidLeave: days(...paidLeave), salary: days(...salary) },
    } as AllowanceEstimate);

  it('only names what applies', () => {
    expect(sumUp([], [], true)).toBe('Jours non indemnisés au début du droit : 7 jours d’attente.');
    expect(sumUp([2, 2], [], false)).toBe(
      'Jours non indemnisés au début du droit : 7 jours d’attente au plus, puis 4 jours de franchise congés payés, répartis sur plusieurs mois.',
    );
    expect(sumUp([2, 2], [1], true)).toContain(
      'puis 4 jours de franchise congés payés et 1 jour de franchise salaires, répartis',
    );
  });
});

describe('describeNotified', () => {
  it('tells apart what is unknown and what is nothing', () => {
    expect(describeNotified({ paidLeaveWaitingDays: null, salaryWaitingDays: null })).toEqual([]);
    expect(describeNotified({ paidLeaveWaitingDays: 0, salaryWaitingDays: 0 })).toEqual([
      'Franchise congés payés : aucune.',
      'Franchise salaires : aucune.',
    ]);
    expect(describeNotified({ paidLeaveWaitingDays: 25, salaryWaitingDays: 1 })).toEqual([
      'Franchise congés payés : 25 jours, à raison de 3 par mois.',
      'Franchise salaires : 1 jour, le premier mois.',
    ]);
  });
});
