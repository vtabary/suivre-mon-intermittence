import { describe, expect, it } from 'vitest';
import type { Work } from './count-hours.ts';
import {
  anniversaryOf,
  countOpenings,
  examinationDate,
  findCatchUp,
  findRights,
  trackProgress,
  type Career,
} from './rights.ts';

/** Cachets of a contract of one day. */
const cachets = (count: number, date: string): Work[] =>
  Array.from({ length: count }, () => ({
    annexe: 10,
    basis: 'day',
    date,
    contractEnd: date,
    employerId: 'a',
  }));

/** Career whose contracts all last one day. */
const career = (works: Work[], changes: Partial<Career> = {}): Career => ({
  works,
  contracts: works.map(({ date }) => ({ start: date, end: date })),
  openings: [],
  ...changes,
});

describe('anniversaryOf', () => {
  it.each([
    // Examples 5 and 14 of the France Travail guide.
    ['2022-10-20', '2023-10-20'],
    ['2022-12-30', '2023-12-30'],
    ['2023-06-01', '2024-06-01'],
    ['2024-02-29', '2025-02-28'],
  ])('after a contract that ends on %s is %s', (contractEnd, anniversary) => {
    expect(anniversaryOf(contractEnd)).toBe(anniversary);
  });
});

describe('examinationDate', () => {
  it('is the day after the anniversary', () => {
    const contracts = [
      { start: '2023-08-10', end: '2023-08-31' },
      { start: '2023-09-02', end: '2023-09-05' },
    ];
    expect(examinationDate('2023-09-01', contracts)).toBe('2023-09-02');
  });

  it('waits for the first day without a contract', () => {
    // End of example 13 of the France Travail guide.
    const contracts = [
      { start: '2023-10-04', end: '2023-10-15' },
      { start: '2023-08-28', end: '2023-10-03' },
      { start: '2023-10-17', end: '2023-10-20' },
    ];
    expect(examinationDate('2023-09-01', contracts)).toBe('2023-10-16');
  });

  it('does not wait after a contract that ends on the anniversary', () => {
    const contracts = [{ start: '2023-09-01', end: '2023-09-01' }];
    expect(examinationDate('2023-09-01', contracts)).toBe('2023-09-02');
  });
});

describe('findRights', () => {
  it('finds nothing without a contract', () => {
    expect(findRights('2026-12-31', career([]))).toBeNull();
    // More than twelve months before the examination.
    expect(findRights('2026-12-31', career(cachets(28, '2025-12-30')))).toBeNull();
  });

  it('counts from the end of the last contract', () => {
    const works = [...cachets(20, '2026-03-05'), ...cachets(23, '2026-05-28')];
    expect(findRights('2026-12-31', career(works))).toMatchObject({
      contractEnd: '2026-05-28',
      period: { start: '2025-05-29', end: '2026-05-28' },
      requiredHours: 507,
      count: { hours: 516, annexe: 10 },
      isMet: true,
    });
  });

  it('leaves out the contracts that end on the day of the examination or later', () => {
    const works = [...cachets(1, '2026-05-05'), ...cachets(1, '2026-05-06')];
    expect(findRights('2026-05-06', career(works))?.contractEnd).toBe('2026-05-05');
  });

  it('goes back to a previous contract when the last one is not enough', () => {
    const works = [
      ...cachets(20, '2025-06-05'),
      ...cachets(23, '2025-08-28'),
      ...cachets(1, '2026-07-20'),
    ];
    expect(findRights('2026-08-01', career(works))).toMatchObject({
      contractEnd: '2025-08-28',
      isMet: true,
    });
  });

  it('gives the shortfall of the last contract when none is enough', () => {
    const works = [...cachets(20, '2026-03-05'), ...cachets(3, '2026-05-05')];
    expect(findRights('2026-12-31', career(works))).toMatchObject({
      contractEnd: '2026-05-05',
      requiredHours: 507,
      count: { hours: 276 },
      isMet: false,
    });
  });

  it('never uses again the hours of the previous rights', () => {
    const works = [
      ...cachets(23, '2026-01-10'),
      ...cachets(20, '2026-03-05'),
      ...cachets(3, '2026-05-05'),
    ];
    const found = findRights('2027-01-11', career(works, { openings: ['2026-01-10'] }));
    expect(found).toMatchObject({
      period: { start: '2026-01-11', end: '2026-05-05' },
      count: { hours: 276 },
      isMet: false,
    });
    // Those rights do not exist yet on the day of an earlier examination.
    expect(findRights('2026-05-06', career(works, { openings: ['2026-06-01'] }))?.count.hours).toBe(
      552,
    );
  });

  describe('over a longer period', () => {
    // The first cachets are one day out of the 365 days that end with the last contract.
    const lengthened = (count: number) => [
      ...cachets(count, '2025-05-28'),
      ...cachets(20, '2025-09-05'),
      ...cachets(20, '2026-05-28'),
    ];

    it('requires 42 more hours for 30 more days', () => {
      const openings = ['2024-12-31'];
      const found = findRights('2026-05-29', career(lengthened(6), { openings }));
      expect(found).toMatchObject({
        contractEnd: '2026-05-28',
        // Example of the France Travail guide: 549 hours over 395 days.
        period: { start: '2025-04-29', end: '2026-05-28' },
        requiredHours: 549,
        count: { hours: 552 },
        isMet: true,
      });
      expect(findRights('2026-05-29', career(lengthened(5), { openings }))).toMatchObject({
        requiredHours: 507,
        count: { hours: 480 },
        isMet: false,
      });
    });

    it('is only for a readmission', () => {
      expect(findRights('2026-05-29', career(lengthened(6)))?.isMet).toBe(false);
    });

    it('stops at the previous rights', () => {
      const found = findRights('2026-05-29', career(lengthened(6), { openings: ['2025-05-10'] }));
      expect(found).toMatchObject({ period: { start: '2025-05-11' }, isMet: true });
      expect(
        findRights('2026-05-29', career(lengthened(6), { openings: ['2025-05-28'] }))?.isMet,
      ).toBe(false);
    });

    it('raises the cap of the trainings', () => {
      const works = [...cachets(8, '2025-05-28'), ...cachets(8, '2026-05-28')];
      const trainings = [{ start: '2025-06-01', end: '2025-08-31', hours: 400 }];
      const openings = ['2024-12-31'];
      const found = findRights('2026-05-29', career(works, { trainings, openings }));
      expect(found).toMatchObject({ requiredHours: 549, count: { hours: 558 } });
      expect(found?.count.training.hours).toBe(366);
    });
  });

  it('credits a long-term illness only after a first opening', () => {
    const works = [...cachets(10, '2026-01-05'), ...cachets(10, '2026-12-30')];
    const absences = [{ kind: 'longTermIllness', start: '2026-03-01', end: '2026-05-31' }] as const;
    const search = (openings: string[]) =>
      findRights('2026-12-31', career(works, { absences: [...absences], openings }));
    expect(search(['2025-06-01'])).toMatchObject({
      period: { start: '2025-12-31' },
      count: { hours: 700 },
    });
    // It then lengthens the period like any other sickness.
    expect(search([])).toMatchObject({
      period: { start: '2025-09-30' },
      count: { hours: 240 },
    });
  });
});

describe('countOpenings', () => {
  it('counts the rights of the ten years that end with the last ones', () => {
    const openings = ['2026-03-14', '2025-03-09', '2025-03-09', '2016-03-15', '2016-03-14'];
    expect(countOpenings(openings, '2026-03-14')).toBe(3);
    expect(countOpenings(openings, '2025-03-09')).toBe(3);
  });
});

describe('findCatchUp', () => {
  // Example 14 of the France Travail guide.
  const months = ['01', '02', '03', '04', '05', '06', '07'];
  const works = [
    ...months.flatMap((month) => cachets(5, `2023-${month}-10`)),
    ...cachets(3, '2023-09-23'),
  ];
  const examination = examinationDate('2023-12-30', []);

  it('applies from 338 to 506 hours', () => {
    const example = career(works, { openings: ['2022-12-30'] });
    expect(findRights(examination, example)).toMatchObject({
      period: { start: '2022-12-31', end: '2023-09-23' },
      count: { hours: 456 },
      isMet: false,
    });
    expect(findCatchUp(examination, example)).toMatchObject({
      period: { start: '2022-12-31', end: '2023-12-30' },
      count: { hours: 456 },
      openings: 1,
    });
  });

  it('does not apply when rights can be opened', () => {
    const enough = [...works, ...cachets(5, '2023-11-10')];
    expect(findRights(examination, career(enough, { openings: ['2022-12-30'] }))?.isMet).toBe(true);
    expect(findCatchUp(examination, career(enough, { openings: ['2022-12-30'] }))).toBeNull();
  });

  it('does not apply under 338 hours, nor without previous rights', () => {
    const openings = ['2022-12-30'];
    const cachetsOfMay = cachets(28, '2023-05-10');
    expect(findCatchUp(examination, career(cachetsOfMay, { openings }))).toBeNull();
    const oneMore = [...cachetsOfMay, ...cachets(1, '2023-06-10')];
    expect(findCatchUp(examination, career(oneMore, { openings }))?.count.hours).toBe(348);
    expect(findCatchUp(examination, career(works))).toBeNull();
  });

  it('counts the rights opened over ten years', () => {
    const openings = [
      '2012-12-30',
      '2012-12-31',
      '2019-11-02',
      '2020-11-20',
      '2021-12-15',
      '2022-12-30',
    ];
    expect(findCatchUp(examination, career(works, { openings }))?.openings).toBe(5);
  });
});

describe('trackProgress', () => {
  const works = [...cachets(20, '2026-03-05'), ...cachets(10, '2026-09-10')];
  const openings = ['2026-01-10'];

  it('separates the hours done, planned and missing at the anniversary', () => {
    expect(trackProgress('2026-06-01', career(works, { openings }), '2027-01-10')).toMatchObject({
      examination: '2027-01-11',
      requiredHours: 507,
      doneHours: 240,
      plannedHours: 120,
      missingHours: 147,
      catchUp: { count: { hours: 360 } },
    });
  });

  it('separates the planned hours that wait for a signature', () => {
    const pending = (count: number, date: string) =>
      cachets(count, date).map((work) => ({ ...work, isPending: true }));
    const at = (today: string, ...more: Work[]) =>
      trackProgress(today, career([...works, ...more], { openings }), '2027-01-10');
    expect(at('2026-06-01', ...pending(3, '2026-10-05'))).toMatchObject({
      doneHours: 240,
      plannedHours: 120,
      pendingHours: 36,
      missingHours: 111,
    });
    // The period stops on September 10th, hence 13 cachets at most: the ten signed ones come first.
    expect(at('2026-06-01', ...pending(20, '2026-09-02'))).toMatchObject({
      plannedHours: 120,
      pendingHours: 36,
    });
    // Once the day is over, the work is done, even without a signature.
    expect(at('2026-11-01', ...pending(3, '2026-10-05'))).toMatchObject({
      doneHours: 396,
      plannedHours: 0,
      pendingHours: 0,
    });
  });

  it('separates the teaching hours that wait for a signature', () => {
    const teaching = [
      { date: '2026-09-15', contractEnd: '2026-09-15', hours: 10, isPending: true },
      { date: '2026-09-16', contractEnd: '2026-09-16', hours: 5 },
    ];
    const all = career([...works, ...cachets(1, '2026-10-05')], { openings, teaching });
    expect(trackProgress('2026-06-01', all, '2027-01-10')).toMatchObject({
      plannedHours: 137,
      pendingHours: 10,
    });
  });

  it('considers the current day as planned', () => {
    const at = (today: string) => trackProgress(today, career(works, { openings }), '2027-01-10');
    expect(at('2026-03-05')).toMatchObject({ doneHours: 0, plannedHours: 360 });
    expect(at('2026-03-06')).toMatchObject({ doneHours: 240, plannedHours: 120 });
  });

  it('splits the absences and the trainings in progress', () => {
    const progress = trackProgress(
      '2026-04-11',
      career(works, {
        openings,
        absences: [{ kind: 'maternity', start: '2026-04-01', end: '2026-04-20' }],
        trainings: [{ start: '2026-04-06', end: '2026-04-15', hours: 20 }],
      }),
      '2027-01-10',
    );
    expect(progress).toMatchObject({ doneHours: 240 + 50 + 10, plannedHours: 120 + 50 + 10 });
  });

  it('never gives more hours done than hours in all', () => {
    const hours = (date: string, count: number): Work => ({
      annexe: 8,
      basis: 'hours',
      hours: count,
      date,
      contractEnd: date,
      employerId: 'a',
    });
    // The planned hours give the majority to annexe 8, whose cap is lower: 208 hours in March.
    const done = [...cachets(14, '2026-03-05'), hours('2026-03-31', 160)];
    const today = '2026-06-01';
    expect(trackProgress(today, career(done, { openings }), '2027-01-10').doneHours).toBe(328);
    const mixed = career([...done, hours('2026-09-10', 10)], { openings });
    const progress = trackProgress(today, mixed, '2027-01-10');
    expect(progress.search?.count).toMatchObject({ hours: 218, annexe: 8 });
    expect(progress).toMatchObject({ doneHours: 218, plannedHours: 0, missingHours: 289 });
    expect(progress.doneCount).toMatchObject({
      annexe: 10,
      hoursByAnnexe: { 8: 160, 10: 168 },
    });
  });

  it('starts from nothing', () => {
    expect(trackProgress('2026-06-01', career([]))).toEqual({
      examination: '2026-06-01',
      search: null,
      requiredHours: 507,
      doneCount: null,
      signedCount: null,
      doneHours: 0,
      plannedHours: 0,
      pendingHours: 0,
      missingHours: 507,
      catchUp: null,
    });
  });

  it('follows the last planned contract without current rights', () => {
    expect(trackProgress('2026-06-01', career(works))).toMatchObject({
      examination: '2026-09-11',
      doneHours: 240,
      plannedHours: 120,
      catchUp: null,
    });
    // The rights are over, and their hours are still used.
    expect(trackProgress('2027-02-01', career(works, { openings }), '2027-01-10')).toMatchObject({
      examination: '2027-02-01',
      doneHours: 360,
      catchUp: null,
    });
  });

  it('keeps the hours done when they are enough, or when a late contract would lose them', () => {
    const enough = [...cachets(28, '2026-03-05'), ...cachets(20, '2026-04-28')];
    expect(
      trackProgress('2026-06-01', career([...enough, ...cachets(1, '2027-12-05')])),
    ).toMatchObject({ examination: '2026-06-01', doneHours: 576, missingHours: 0 });
    const late = [...cachets(20, '2026-03-31'), ...cachets(1, '2027-12-05')];
    expect(trackProgress('2026-06-01', career(late))).toMatchObject({
      examination: '2026-06-01',
      doneHours: 240,
    });
  });
});
