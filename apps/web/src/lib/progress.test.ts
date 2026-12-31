import {
  findRights,
  monthlyCap,
  trackProgress,
  type MonthHours,
  type Period,
  type Work,
} from '@smi/rules';
import type { Contract } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import {
  describeElapsed,
  elapsedPeriod,
  explainMonth,
  explainPeriod,
  forecastAnnexe,
  meterShares,
  monthlyHours,
  toCareer,
} from './progress';

const contract = (annexe: Contract['annexe'], hours: number | null): Contract => ({
  id: annexe,
  employerId: 'a',
  label: '',
  annexe,
  status: 'signed',
  startDate: '2026-06-01',
  endDate: '2026-06-03',
  createdAt: '2026-06-01T10:00:00.000Z',
  paidOn: null,
  entries: [
    {
      id: 'e',
      date: '2026-06-02',
      basis: hours === null ? 'day' : 'hours',
      hours,
      rehearsal: false,
      grossCents: null,
    },
  ],
});

describe('toCareer', () => {
  it('sorts what was entered, without the general scheme', () => {
    const career = toCareer({
      contracts: [
        contract('10', null),
        contract('8', 7),
        contract('teaching', 3),
        contract('general', 5),
      ],
      periods: [
        { id: 'p', kind: 'training', startDate: '2026-01-01', endDate: '2026-01-02', hours: 9 },
        { id: 'q', kind: 'sickness', startDate: '2026-02-01', endDate: '2026-02-02', hours: null },
      ],
      entitlements: [
        {
          id: 'r',
          annexe: '10',
          contractEndDate: '2025-03-15',
          anniversaryDate: '2026-03-15',
          dailyAllowanceCents: null,
          paidLeaveWaitingDays: null,
          salaryWaitingDays: null,
          remainingDays: null,
          remainingOn: null,
        },
      ],
      profile: { birthDate: '1985-04-12', alsaceMoselle: false, csgRate: 'standard' },
    });
    const day = { date: '2026-06-02', contractEnd: '2026-06-03', isPending: false };
    expect(career).toEqual({
      works: [
        { ...day, employerId: 'a', annexe: 10, basis: 'day' },
        { ...day, employerId: 'a', annexe: 8, basis: 'hours', hours: 7 },
      ],
      contracts: Array(2).fill({ start: '2026-06-01', end: '2026-06-03' }),
      teaching: [{ ...day, hours: 3 }],
      trainings: [{ start: '2026-01-01', end: '2026-01-02', hours: 9 }],
      absences: [{ kind: 'sickness', start: '2026-02-01', end: '2026-02-02' }],
      openings: ['2025-03-15'],
      generalOpenings: [],
      birthDate: '1985-04-12',
    });
  });
});

describe('explainMonth', () => {
  const explain = (month: string, period: Period, capAnnexe: 8 | 10, workedHours: number) => {
    const cap = monthlyCap(capAnnexe, month, period, 1);
    const wholeMonthCap = capAnnexe === 10 ? 336 : 208;
    const hours: MonthHours = {
      month,
      workedHours,
      cap,
      wholeMonthCap,
      hours: Math.min(workedHours, cap),
    };
    return explainMonth(hours, period, { capAnnexe }).map((line) => line.replace(/\s/g, ' '));
  };
  const period = { start: '2025-11-11', end: '2026-11-10' };

  it('explains the end of the period', () => {
    expect(explain('2026-11', period, 10, 180)).toEqual([
      'La période s’arrête le 10 nov. 2026 : 10 jours couverts, donc 13 cachets (156 h) au plus au lieu de 28.',
      'Calcul : 28 ÷ 20,8 × 10 jours = 13,46, arrondi à 13.',
      '24 h au-delà du plafond ne comptent pas.',
    ]);
  });

  it('explains a cap that exceeds the usual one', () => {
    expect(explain('2026-06', { start: '2025-06-26', end: '2026-06-25' }, 8, 7)).toEqual([
      'La période s’arrête le 25 juin 2026 : 25 jours couverts, donc 250 h au plus au lieu de 208 h.',
      'Calcul : 208 ÷ 20,8 × 25 jours = 250.',
    ]);
  });

  it('explains the days of sickness, and both ends of a short period', () => {
    const neutralizedDays = new Set(['2026-06-10', '2026-06-11', '2026-07-01']);
    const short = { start: '2026-06-05', end: '2026-06-20', neutralizedDays };
    expect(explain('2026-06', short, 8, 7)[0]).toBe(
      'La période commence le 5 juin 2026, la période s’arrête le 20 juin 2026, 2 jours de maladie entre deux contrats sont retirés : 14 jours couverts, donc 140 h au plus au lieu de 208 h.',
    );
  });

  it('says nothing of a usual cap, nor of one that a partial month keeps', () => {
    expect(explain('2026-06', period, 10, 336)).toEqual([]);
    expect(explain('2026-06', { start: '2025-06-26', end: '2026-06-25' }, 10, 12)).toEqual([]);
    expect(explain('2026-06', period, 10, 348)).toHaveLength(1);
  });
});

describe('explainPeriod', () => {
  it('explains why it is cut', () => {
    const career = {
      works: [],
      contracts: [{ start: '2026-06-01', end: '2026-06-03' }],
      openings: ['2026-01-10'],
    };
    const search = findRights('2026-07-01', career);
    if (!search) throw new Error('No search');
    expect(explainPeriod(search, career.openings).join(' ')).toContain('droit précédent');
    expect(explainPeriod(search, ['2025-01-10'])).toHaveLength(1);
  });
});

describe('forecastAnnexe', () => {
  const work = (annexe: 8 | 10, date: string, hours: number): Work => ({
    annexe,
    basis: 'hours',
    hours,
    date,
    contractEnd: date,
    employerId: 'a',
  });
  const forecast = (...works: Work[]) => {
    const contracts = works.map(({ date }) => ({ start: date, end: date }));
    return forecastAnnexe(trackProgress('2026-06-01', { works, contracts, openings: [] })).map(
      ({ basis, annexe, hoursByAnnexe }) => [basis, annexe, hoursByAnnexe],
    );
  };
  const done = 'Selon les dates faites';
  const all = 'Selon les dates faites et prévues';

  it('gives nothing without work', () => {
    expect(forecast()).toEqual([]);
  });

  it('gives a single value when the planned dates do not change it', () => {
    expect(forecast(work(10, '2026-05-04', 20), work(8, '2026-05-05', 8))).toEqual([
      [done, 10, { 8: 8, 10: 20 }],
    ]);
    expect(forecast(work(10, '2026-05-04', 20), work(8, '2026-07-05', 8))).toEqual([
      [all, 10, { 8: 8, 10: 20 }],
    ]);
    expect(forecast(work(8, '2026-07-05', 8))).toEqual([[all, 8, { 8: 8, 10: 0 }]]);
  });

  it('gives both values when the planned dates reverse the majority', () => {
    expect(forecast(work(10, '2026-05-04', 20), work(8, '2026-07-05', 30))).toEqual([
      [done, 10, { 8: 0, 10: 20 }],
      [all, 8, { 8: 30, 10: 20 }],
    ]);
  });

  it('does not settle a tie', () => {
    expect(forecast(work(10, '2026-05-04', 20), work(8, '2026-07-05', 20))).toEqual([
      [done, 10, { 8: 0, 10: 20 }],
      [all, null, { 8: 20, 10: 20 }],
    ]);
  });
});

describe('elapsedPeriod', () => {
  const rights = { contractEndDate: '2025-12-31', anniversaryDate: '2026-12-31' };

  it.each([
    ['2025-12-30', 0],
    ['2026-01-01', 0],
    ['2026-01-02', 1],
    ['2026-10-01', 273],
    ['2026-12-31', 364],
  ])('counts the days that are over on %s', (today, days) => {
    expect(elapsedPeriod(rights, today)).toEqual({
      days,
      totalDays: 365,
      share: (days / 365) * 100,
    });
  });

  it('needs current rights', () => {
    expect(elapsedPeriod(undefined, '2026-06-01')).toBeUndefined();
    expect(elapsedPeriod(rights, '2027-01-01')).toBeUndefined();
  });

  it('is compared with a steady pace', () => {
    const progress = trackProgress('2026-10-01', { works: [], contracts: [], openings: [] });
    const text = describeElapsed({ days: 274, totalDays: 365, share: 75 }, progress);
    expect(text.replace(/\s/g, ' ')).toBe(
      '75 % de la période avant la date anniversaire est passée (274 jours sur 365). À un rythme régulier, 380 h seraient déjà faites : vous en avez 0 h.',
    );
  });
});

describe('meterShares', () => {
  const requiredHours = 500;

  it('puts what is not signed after the planned hours', () => {
    expect(
      meterShares({ requiredHours, doneHours: 200, plannedHours: 100, pendingHours: 50 }),
    ).toEqual({ done: 40, planned: 20, pending: 10 });
  });

  it('stops at the required hours', () => {
    expect(
      meterShares({ requiredHours, doneHours: 200, plannedHours: 250, pendingHours: 100 }),
    ).toEqual({ done: 40, planned: 50, pending: 10 });
  });
});

describe('monthlyHours', () => {
  it('separates the hours of each month, without skipping one', () => {
    const works: Work[] = [
      ['2026-04-10', 8],
      ['2026-06-02', 6],
      ['2026-06-20', 5],
      ['2026-06-21', 4, true],
    ].map(([date, hours, isPending = false]) => ({
      annexe: 8,
      basis: 'hours',
      hours: Number(hours),
      date: String(date),
      contractEnd: String(date),
      employerId: 'a',
      isPending: Boolean(isPending),
    }));
    const contracts = works.map(({ date }) => ({ start: date, end: date }));
    expect(monthlyHours(trackProgress('2026-06-10', { works, contracts, openings: [] }))).toEqual([
      { month: '2026-04', done: 8, planned: 0, pending: 0 },
      { month: '2026-05', done: 0, planned: 0, pending: 0 },
      { month: '2026-06', done: 6, planned: 5, pending: 4 },
    ]);
  });
});
