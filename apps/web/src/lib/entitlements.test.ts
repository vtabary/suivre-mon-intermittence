import type { Entitlement } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { currentEntitlement } from './entitlements';

const entitlement = (contractEndDate: string, anniversaryDate: string): Entitlement => ({
  id: contractEndDate,
  annexe: '10',
  contractEndDate,
  anniversaryDate,
  dailyAllowanceCents: null,
  paidLeaveWaitingDays: null,
  salaryWaitingDays: null,
  remainingDays: null,
  remainingOn: null,
});

describe('currentEntitlement', () => {
  // Opened before the anniversary of the previous one.
  const latest = entitlement('2026-02-20', '2027-02-20');
  const all = [latest, entitlement('2025-03-15', '2026-03-15')];

  it.each(['2026-03-01', '2027-02-20'])('is the latest on %s', (today) => {
    expect(currentEntitlement(all, today)).toBe(latest);
  });

  it('is missing after the anniversary, or without any', () => {
    expect(currentEntitlement(all, '2027-02-21')).toBeUndefined();
    expect(currentEntitlement([], '2026-03-01')).toBeUndefined();
  });
});
