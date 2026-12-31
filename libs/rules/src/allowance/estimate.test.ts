import { describe, expect, it } from 'vitest';
import type { Career } from '../eligibility/rights.ts';
import { trackProgress } from '../eligibility/rights.ts';
import { estimateAllowance } from './estimate.ts';

const taxpayer = { csgRate: 'standard', alsaceMoselle: false } as const;

/** Contracts of annexe 8 that each last a month. */
const months = ['2026-02', '2026-03', '2026-04', '2026-05', '2026-06'];
const contracts = months.map((month) => ({ start: `${month}-01`, end: `${month}-28` }));
const career: Career = {
  works: contracts.map(({ start, end }) => ({
    annexe: 8,
    basis: 'hours',
    hours: 160,
    date: start,
    contractEnd: end,
    employerId: 'a',
  })),
  contracts,
  openings: [],
};
const pay = contracts.map((contract) => ({
  ...contract,
  annexe: 8 as const,
  entries: [{ date: contract.start, grossCents: 360_000, hours: 160 }],
}));

const estimate = (today: string, changes: Partial<Career> = {}) => {
  const changed = { ...career, ...changes };
  return estimateAllowance(trackProgress(today, changed), changed, pay, taxpayer);
};

describe('estimateAllowance', () => {
  it('gives nothing without a contract', () => {
    expect(estimate('2026-12-31', { works: [], contracts: [] })).toBeNull();
  });

  it('goes from the salary to the net allowance', () => {
    // Example 6 of the France Travail guide, then the deductions of December 2026.
    expect(estimate('2026-12-31')).toMatchObject({
      annexe: 8,
      isTied: false,
      hours: 800,
      salary: { cents: 1_800_000 },
      daily: { cents: 6478 },
      pension: 167,
      grossCents: 6311,
      deductions: { csg: 11, crds: 0, netCents: 6300 },
      // 100 days of work give 10 days. 18 000 ÷ 1 867,02 × 180 ÷ (3 × 61,55) is under 27 days.
      waiting: {
        workedDays: 100,
        paidLeave: { total: 10, months: [2, 2, 2, 2, 2] },
        averageDailyWage: 18_000,
        monthlySmic: 186_702,
        salary: { total: 0 },
      },
      isWaitingPeriodSure: true,
      isProjected: false,
    });
  });

  it('counts the absences, but not the teaching', () => {
    const changed = estimate('2026-12-31', {
      absences: [
        { kind: 'maternity', start: '2025-10-01', end: '2025-10-10' },
        { kind: 'workAccident', start: '2025-11-01', end: '2025-11-10' },
      ],
      teaching: [{ date: '2025-12-01', contractEnd: '2025-12-01', hours: 20 }],
    });
    expect(changed).toMatchObject({
      hours: 900,
      salary: { absenceDays: 10, cents: 1_850_704 },
      // 18 507.04 € over 850 hours: the work accident is left out.
      pension: 162,
    });
  });

  it('spreads the days without allowance over what is left of the rights', () => {
    const paid = pay.map((contract) => ({
      ...contract,
      entries: contract.entries.map((entry) => ({ ...entry, grossCents: 720_000 })),
    }));
    const openings = ['2025-06-28'];
    const changed = { ...career, openings };
    // The last contract ended on 28 June 2026: six months are left, over seven civil months.
    const progress = trackProgress('2026-12-28', changed);
    expect(estimateAllowance(progress, changed, paid, taxpayer)).toMatchObject({
      isWaitingPeriodSure: false,
      // 36 000 ÷ 1 867,02 × 360 ÷ (3 × 61,55) − 27
      waiting: { salary: { total: 10, months: [2, 2, 2, 2, 2] } },
    });
  });

  it('treats a long-term illness as a sickness before the first rights', () => {
    const illness = { kind: 'longTermIllness', start: '2025-10-01', end: '2025-10-10' } as const;
    expect(estimate('2026-12-31', { absences: [illness] })?.salary.absenceDays).toBe(0);
    const openings = ['2025-01-31'];
    expect(estimate('2026-12-31', { absences: [illness], openings })?.salary.absenceDays).toBe(10);
  });

  it('tells when the parameters are not known yet', () => {
    const progress = { ...trackProgress('2026-12-31', career), examination: '2028-01-01' };
    expect(estimateAllowance(progress, career, pay, taxpayer)?.isProjected).toBe(true);
  });
});
