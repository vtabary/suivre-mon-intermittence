import type { Employer, Entitlement, Onboarding } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { emptyTerms } from '@/lib/contract-draft';
import { emptyDraft } from '@/lib/entitlement-draft';
import { canOpen, completeStep, remainingSteps, stepBefore, stepOfPath } from '@/lib/onboarding';
import {
  describeDays,
  newQuickContract,
  readQuickContract,
  toCountedContract,
} from '@/lib/onboarding-contract';
import { kindOf, readCard, readPeriods } from '@/lib/onboarding-periods';
import {
  countedFrom,
  describeMismatch,
  describeRightProblem,
  startDraft,
} from '@/lib/onboarding-right';

const today = '2026-12-28';
const at = (step: Onboarding['step'], situation: Onboarding['situation'] = 'current') =>
  ({ step, situation, trade: 'both' }) satisfies Onboarding;

describe('steps', () => {
  it('have addresses, and open in order', () => {
    expect(stepOfPath('/bienvenue/')).toBe('situation');
    expect(stepOfPath('/bienvenue/contrats')).toBe('contracts');
    expect(stepOfPath('/bienvenue/autre')).toBeUndefined();
    expect(canOpen(at('contracts'), 'right')).toBe(true);
    expect(canOpen(at('contracts'), 'absences')).toBe(false);
    expect(canOpen(at('absences', 'first'), 'right')).toBe(false);
    expect(canOpen({ ...at('done'), situation: null }, 'done')).toBe(false);
  });

  it('follow each other, without the rights for a first opening', () => {
    expect(completeStep(at('situation'), 'situation').next).toBe('right');
    expect(completeStep(at('situation', 'first'), 'situation').next).toBe('contracts');
    expect(completeStep(at('absences'), 'absences')).toEqual({ saved: at('done'), next: 'done' });
    expect(stepBefore('contracts', 'first')).toBe('situation');
    expect(stepBefore('done', 'current')).toBe('absences');
    expect(remainingSteps(at('contracts'))).toEqual(['contracts', 'absences']);
  });

  it('are kept when one is changed, unless the situation is another one', () => {
    expect(completeStep(at('absences'), 'right').saved.step).toBe('absences');
    expect(completeStep(at('absences'), 'situation', { trade: '8' }).saved.step).toBe('absences');
    const changed = completeStep(at('absences', 'first'), 'situation', { situation: 'ended' });
    expect(changed).toEqual({ saved: at('right', 'ended'), next: 'right' });
    expect(completeStep(at('done'), 'situation', { situation: 'first' }).saved.step).toBe('done');
  });
});

describe('rights', () => {
  const rights: Entitlement = {
    id: 'a',
    annexe: '8',
    contractEndDate: '2026-03-14',
    anniversaryDate: '2027-03-14',
    dailyAllowanceCents: 5640,
    paidLeaveWaitingDays: 3,
    salaryWaitingDays: null,
    remainingDays: null,
    remainingOn: null,
  };

  it('start from the saved ones of the same kind, and otherwise from the trade', () => {
    expect(startDraft(rights, 'current', '10')).toMatchObject({ annexe: '8', allowance: '56,4' });
    expect(startDraft(rights, 'general', '10')).toMatchObject({
      annexe: 'general',
      contractEndDate: '2026-03-14',
      anniversaryDate: '',
      allowance: '',
    });
    expect(startDraft(undefined, 'current', '10').annexe).toBe('10');
    expect(startDraft(undefined, 'current', 'both').annexe).toBe('');
  });

  it('must match the situation', () => {
    const draft = startDraft(rights, 'current', null);
    expect(describeMismatch(draft, 'current', today)).toBeUndefined();
    expect(describeMismatch(draft, 'ended', today)).toContain('pas encore passée');
    expect(describeMismatch(draft, 'current', '2027-03-15')).toContain('est passée');
    expect(describeMismatch(emptyDraft, 'current', today)).toBeUndefined();
  });

  it('are checked', () => {
    const draft = startDraft(rights, 'current', null);
    expect(describeRightProblem(draft)).toBeUndefined();
    expect(describeRightProblem({ ...draft, annexe: '' })).toContain('annexe');
    expect(describeRightProblem({ ...draft, allowance: 'x' })).toContain('allocation');
    expect(describeRightProblem({ ...draft, contractEndDate: '' })).toContain('incorrectes');
  });

  it('tell from which day the contracts are asked for', () => {
    expect(countedFrom(undefined, today)).toBe('2025-12-29');
    expect(countedFrom(rights, today)).toBe('2026-03-15');
    // Lengthened rights, which started more than a year ago.
    const long = { ...rights, contractEndDate: '2025-10-01' };
    expect(countedFrom(long, today)).toBe('2025-10-02');
    const ended = { ...rights, contractEndDate: '2025-06-30', anniversaryDate: '2026-06-30' };
    expect(countedFrom(ended, today)).toBe('2025-12-29');
    expect(countedFrom({ ...rights, annexe: 'general' }, today)).toBe('2026-03-15');
  });
});

describe('quick contract', () => {
  const employers: Employer[] = [{ id: 'e', name: 'Théâtre Élan', siret: null }];
  const contract = {
    ...newQuickContract('10'),
    employer: 'theatre elan ',
    days: ['2026-12-01', '2026-12-03'],
  };

  it('uses a known employer, or names a new one', () => {
    expect(readQuickContract(contract, employers).request).toMatchObject({
      employer: { id: 'e' },
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      entries: [{ basis: 'day', hours: null }, { date: '2026-12-03' }],
    });
    expect(
      readQuickContract({ ...contract, employer: ' Autre ' }, employers).request,
    ).toMatchObject({ employer: { name: 'Autre' } });
  });

  it('explains what is missing', () => {
    const problemOf = (changes: object) =>
      readQuickContract({ ...contract, ...changes }, employers).problem;
    expect(problemOf({ employer: ' ' })).toContain('employeur');
    expect(problemOf({ days: [] })).toContain('au moins un jour');
    expect(problemOf({ annexe: '8' })).toContain('heures');
  });

  it('is counted before it is saved', () => {
    const hours = { ...contract, annexe: '8' as const, terms: { ...emptyTerms, hours: '7,5' } };
    expect(describeDays(contract)).toMatch(/^2\sjours, 24\sh$/);
    expect(describeDays(hours)).toMatch(/15\sh$/);
    expect(describeDays({ ...hours, terms: emptyTerms })).toContain('à préciser');
    expect(describeDays({ ...contract, days: [] })).toContain('au moins un jour');
    expect(toCountedContract(contract, employers)?.employerId).toBe('e');
    expect(toCountedContract({ ...hours, terms: emptyTerms }, employers)).toBeUndefined();
  });
});

describe('absences', () => {
  const dates = { startDate: '2026-08-24', endDate: '2026-08-30' };
  const drafts = readPeriods([
    { id: 'm', kind: 'maternity', ...dates, hours: null },
    { id: 't', kind: 'training', ...dates, hours: 32.5 },
  ]);

  it('fill the cards with what is saved', () => {
    expect(drafts.parental).toMatchObject({ isOn: true, id: 'm', parentalKind: 'maternity' });
    expect(drafts.training).toMatchObject({ isOn: true, hours: '32,5' });
    expect(drafts.sickness.isOn).toBe(false);
  });

  it('save the leave of a father as a sickness, as the rules count it', () => {
    expect(kindOf('parental', { ...drafts.parental, parentalKind: 'paternity' })).toBe('sickness');
    expect(kindOf('parental', { ...drafts.parental, parentalKind: '' })).toBeUndefined();
  });

  it('are checked', () => {
    expect(readCard('training', drafts.training).request?.hours).toBe(32.5);
    expect(readCard('parental', { ...drafts.sickness, ...dates }).problem).toContain('nature');
    expect(readCard('sickness', drafts.sickness).problem).toContain('premier et le dernier');
    expect(readCard('training', { ...drafts.training, hours: '' }).problem).toContain('heures');
    const reversed = { ...drafts.training, endDate: '2026-08-01' };
    expect(readCard('training', reversed).problem).toContain('doit suivre');
  });
});
