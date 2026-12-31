import { describe, expect, it } from 'vitest';
import { entitlementRequestSchema } from './entitlement.ts';

const entitlement = {
  annexe: '10',
  contractEndDate: '2026-03-15',
  anniversaryDate: '2027-03-15',
  dailyAllowanceCents: 5243,
  paidLeaveWaitingDays: 18,
  salaryWaitingDays: 32,
  remainingDays: null,
  remainingOn: null,
};

const general = {
  remainingDays: 120,
  remainingOn: '2026-12-31',
  annexe: 'general',
  paidLeaveWaitingDays: null,
  salaryWaitingDays: null,
};

/** Paths of the values that are refused. */
const refused = (changes: object) =>
  entitlementRequestSchema
    .safeParse({ ...entitlement, ...changes })
    .error?.issues.map(({ path }) => path.join('.'));

describe('entitlementRequestSchema', () => {
  it.each([
    {},
    { annexe: '8' },
    { dailyAllowanceCents: null },
    { anniversaryDate: '2027-09-01' },
    { paidLeaveWaitingDays: null, salaryWaitingDays: null },
    { paidLeaveWaitingDays: 0, salaryWaitingDays: 0 },
    { ...general },
    { ...general, remainingDays: 0, dailyAllowanceCents: null },
  ])('accepts %o', (changes) => {
    expect(refused(changes)).toBeUndefined();
  });

  it.each([
    ['annexe', { annexe: 'teaching' }],
    ['contractEndDate', { contractEndDate: '0026-03-15' }],
    ['anniversaryDate', { anniversaryDate: '2026-03-15' }],
    ['dailyAllowanceCents', { dailyAllowanceCents: 0 }],
    ['dailyAllowanceCents', { dailyAllowanceCents: 52.43 }],
    ['paidLeaveWaitingDays', { paidLeaveWaitingDays: 31 }],
    ['paidLeaveWaitingDays', { paidLeaveWaitingDays: 2.5 }],
    ['salaryWaitingDays', { salaryWaitingDays: -1 }],
    // Each kind of rights has fields of its own.
    ['remainingDays', { remainingDays: 120 }],
    ['remainingOn', { remainingOn: '2026-12-31' }],
    ['remainingDays', { ...general, remainingDays: -1 }],
    ['remainingDays', { ...general, remainingDays: null }],
    ['remainingOn', { ...general, remainingOn: null }],
    ['remainingOn', { ...general, remainingOn: '2026-03-14' }],
    ['paidLeaveWaitingDays', { ...general, salaryWaitingDays: 3 }],
  ])('refuses %s in %o', (path, changes) => {
    expect(refused(changes)).toEqual([path]);
  });
});
