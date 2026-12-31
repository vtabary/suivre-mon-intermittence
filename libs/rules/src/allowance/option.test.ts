import { describe, expect, it } from 'vitest';
import { findRights, trackProgress, type Career } from '../eligibility/rights.ts';
import { estimateAllowance } from './estimate.ts';
import { findOption, type GeneralRights } from './option.ts';

const taxpayer = { csgRate: 'standard', alsaceMoselle: false } as const;

/** Contracts of annexe 8, of 160 hours each: the fourth one reaches 507 hours. */
const contracts = ['02', '03', '04', '05', '06'].map((month) => ({
  start: `2026-${month}-01`,
  end: `2026-${month}-28`,
}));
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
  generalOpenings: ['2025-12-31'],
};
const paid = contracts.map((contract) => ({
  ...contract,
  annexe: 8 as const,
  entries: [{ date: contract.start, grossCents: 360_000, hours: 160 }],
}));
const rights: GeneralRights = { dailyCents: 3000, remainingDays: 100, remainingOn: null };

const find = (today: string, changes: Partial<GeneralRights> = {}, own: Partial<Career> = {}) =>
  findOption(today, { ...career, ...own }, paid, taxpayer, { ...rights, ...changes });

describe('findOption', () => {
  it('is the day after the contract that reaches the hours', () => {
    expect(find('2026-01-10')).toMatchObject({
      date: '2026-05-29',
      search: { contractEnd: '2026-05-28', requiredHours: 507 },
      isMet: true,
      isOver: false,
      isLow: false,
    });
  });

  it('waits for a contract that ends today, and is today once it is over', () => {
    expect(find('2026-05-28')?.date).toBe('2026-05-29');
    expect(find('2026-05-29')?.date).toBe('2026-05-29');
    expect(find('2026-06-10')?.date).toBe('2026-06-10');
  });

  it('is missing without enough hours', () => {
    expect(find('2026-01-10', {}, { works: career.works.slice(0, 3) })).toBeNull();
  });

  it('compares the amounts, 30 % included', () => {
    const { amounts } = find('2026-01-10') ?? {};
    // 80 days of work give 8 days of paid leave, besides the 7 days of the waiting period.
    expect(amounts).toMatchObject({ days: 350, remainingCents: 300_000, requiredCents: 390_000 });
    // Every contract is over: no other day can be better.
    const newCents = find('2026-06-29')?.amounts?.newCents ?? 0;
    // Exactly 1.3 times what is left, then a little more.
    const limit = Math.floor(newCents / 1.3);
    expect(find('2026-06-29', { dailyCents: limit, remainingDays: 1 })?.isMet).toBe(true);
    expect(find('2026-06-29', { dailyCents: limit + 2, remainingDays: 1 })?.isMet).toBe(false);
  });

  it('waits for the contract that makes the amounts enough', () => {
    const first = find('2026-01-10')?.amounts?.newCents ?? 0;
    const later = find('2026-06-29')?.amounts?.newCents ?? 0;
    expect(later).toBeGreaterThan(first);
    const dailyCents = Math.floor(later / 1.3);
    expect(find('2026-01-10', { dailyCents, remainingDays: 1 })).toMatchObject({
      date: '2026-06-29',
      isMet: true,
    });
    // Never enough: the closest one is returned.
    expect(find('2026-01-10', { dailyCents: later, remainingDays: 1 })).toMatchObject({
      date: '2026-06-29',
      isMet: false,
    });
  });

  it('does not compare the amounts up to 20 € a day', () => {
    const remainingDays = 2000;
    expect(find('2026-01-10', { dailyCents: 2000, remainingDays })).toMatchObject({
      date: '2026-05-29',
      isLow: true,
      isMet: true,
    });
    expect(find('2026-01-10', { dailyCents: 2001, remainingDays })?.isMet).toBe(false);
    expect(find('2026-01-10', { dailyCents: 2000, remainingDays: null })?.isMet).toBe(true);
  });

  it('cannot tell without the allowance or the days left', () => {
    for (const changes of [{ dailyCents: null }, { remainingDays: null }]) {
      expect(find('2026-01-10', changes)).toMatchObject({
        date: '2026-05-29',
        amounts: null,
        isMet: null,
      });
    }
  });

  it('gives nothing up once the rights are over', () => {
    expect(find('2026-01-10', { remainingDays: 0, dailyCents: null })).toMatchObject({
      date: '2026-05-29',
      isOver: true,
      isMet: true,
    });
  });
});

describe('findOption, once the days left go down', () => {
  const dailyCents = 9000;

  it('waits for them to be low enough, between two contracts', () => {
    const changes = { dailyCents, remainingDays: 300, remainingOn: '2026-06-30' };
    const option = find('2026-07-01', changes);
    expect(option).toMatchObject({ isMet: true, isOver: false });
    const { amounts, date = '' } = option ?? {};
    expect(date > '2026-07-01').toBe(true);
    expect(amounts?.remainingDays).toBeLessThan(300);
    // The first day: one more day left would be too many.
    const required = ((amounts?.remainingDays ?? 0) + 1) * dailyCents * 1.3;
    expect(amounts?.newCents).toBeLessThan(required);
    expect(find('2026-07-01', { ...changes, remainingOn: null })?.isMet).toBe(false);
  });

  it('counts those paid until a planned contract, but not those that work postpones', () => {
    const changes = { dailyCents, remainingDays: 100, remainingOn: '2026-04-30' };
    // 70 % of the 3 600 € of May are worth the 28 days until the option: none is paid.
    expect(find('2026-04-30', changes)).toMatchObject({
      date: '2026-05-29',
      amounts: { remainingDays: 100 },
    });
  });

  it('gives nothing up once no day is left', () => {
    const changes = { dailyCents, remainingDays: 5, remainingOn: '2026-06-28' };
    expect(find('2026-08-01', changes)).toMatchObject({ date: '2026-08-01', isOver: true });
  });
});

describe('rights of the general scheme', () => {
  it('use the hours done until the end of their contract', () => {
    const search = findRights('2026-12-31', { ...career, generalOpenings: ['2026-02-28'] });
    expect(search).toMatchObject({ period: { start: '2026-03-01' }, isMet: true });
    expect(search?.count.hours).toBe(640);
  });

  it('do not lengthen the period, unlike those of annexes 8 and 10', () => {
    const [first] = career.works;
    if (!first) throw new Error('No work');
    // 160 hours a year before the four contracts that stay, whose last one is removed.
    const old = { ...first, date: '2025-04-10', contractEnd: '2025-04-10' };
    const own = {
      ...career,
      works: [old, ...career.works.slice(2)],
      contracts: [{ start: old.date, end: old.date }, ...career.contracts.slice(2)],
    };
    const general = findRights('2026-12-31', { ...own, generalOpenings: ['2025-01-31'] });
    expect(general).toMatchObject({ requiredHours: 507, isMet: false });
    const annexe = findRights('2026-12-31', {
      ...own,
      generalOpenings: [],
      openings: ['2025-01-31'],
    });
    expect(annexe).toMatchObject({ isMet: true });
    expect(annexe?.requiredHours).toBeGreaterThan(507);
  });

  it('make the waiting period unsure', () => {
    const progress = trackProgress('2026-12-31', career);
    expect(estimateAllowance(progress, career, paid, taxpayer)?.isWaitingPeriodSure).toBe(false);
  });
});
