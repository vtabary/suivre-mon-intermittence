import type { Contract, WorkEntry } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { shownStatus } from '@/lib/contracts';
import { paymentOfContract } from '@/lib/payments';

const entry = (paidOn: string | null): WorkEntry => ({
  id: 'e',
  date: '2026-06-10',
  basis: 'day',
  hours: null,
  rehearsal: false,
  grossCents: null,
  paidOn,
});
const contract: Contract = {
  id: 'c',
  employerId: 'a',
  label: '',
  annexe: '10',
  status: 'signed',
  startDate: '2026-06-10',
  endDate: '2026-06-10',
  createdAt: '2026-06-01T10:00:00.000Z',
  entries: [entry(null)],
};

describe('paymentOfContract', () => {
  const paid = entry('2026-06-01');
  it.each([
    ['unpaid until its last day', [entry(null)], '2026-06-10', 'upcoming'],
    ['unpaid after its last day', [entry(null)], '2026-06-11', 'late'],
    ['partly paid', [paid, entry(null)], '2026-06-11', 'late'],
    ['paid before the work', [paid], '2026-06-05', 'paid'],
  ])('describes a contract %s', (_, entries, today, expected) => {
    expect(paymentOfContract({ ...contract, entries }, today)).toBe(expected);
  });
});

describe('shownStatus', () => {
  it.each([
    ['signed', '2026-06-10', 'signed'],
    ['signed', '2026-06-11', 'finished'],
    ['pending', '2026-06-11', 'pending'],
  ] as const)('shows a %s contract on %s as %s', (status, today, expected) => {
    expect(shownStatus({ ...contract, status }, today)).toBe(expected);
  });
});
