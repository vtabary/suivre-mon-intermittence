import { findRights, monthlyCap, type MonthHours, type Period } from '@smi/rules';
import type { Contract } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { explainMonth, explainPeriod, toCareer } from './progress';

const contract = (annexe: Contract['annexe'], hours: number | null): Contract => ({
  id: annexe,
  employerId: 'a',
  label: '',
  annexe,
  status: 'signed',
  startDate: '2026-06-01',
  endDate: '2026-06-03',
  createdAt: '2026-06-01T10:00:00.000Z',
  entries: [
    {
      id: 'e',
      date: '2026-06-02',
      basis: hours === null ? 'day' : 'hours',
      hours,
      rehearsal: false,
      grossCents: null,
      paidOn: null,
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
        },
      ],
      profile: { birthDate: '1985-04-12', alsaceMoselle: false, csgRate: 'standard' },
    });
    const day = { date: '2026-06-02', contractEnd: '2026-06-03' };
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
