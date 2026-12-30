import type { Contract, WorkEntry } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import { shownStatus } from '@/lib/contracts';
import {
  groupByEmployer,
  isGrossMissing,
  listPayments,
  paymentOfContract,
  sumUpPayments,
} from '@/lib/payments';

const entry: WorkEntry = {
  id: 'e',
  date: '2026-06-10',
  basis: 'day',
  hours: null,
  rehearsal: false,
  grossCents: null,
};
const contract: Contract = {
  id: 'c',
  employerId: 'a',
  label: '',
  annexe: '10',
  status: 'signed',
  startDate: '2026-06-10',
  endDate: '2026-06-10',
  createdAt: '2026-06-01T10:00:00.000Z',
  paidOn: null,
  entries: [entry],
};

describe('paymentOfContract', () => {
  it.each([
    ['unpaid until its last day', null, '2026-06-10', 'upcoming'],
    ['unpaid after its last day', null, '2026-06-11', 'late'],
    ['paid before its end', '2026-06-01', '2026-06-05', 'paid'],
  ])('describes a contract %s', (_, paidOn, today, expected) => {
    expect(paymentOfContract({ ...contract, paidOn }, today)).toBe(expected);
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

describe('listPayments', () => {
  it('counts the contracts whose gross is incomplete, and still sums up what is known', () => {
    const entries = [{ ...entry, grossCents: 10_000 }, entry, entry];
    const total = sumUpPayments(listPayments([{ ...contract, entries }], '2026-06-11'));
    expect(total).toEqual({ count: 1, grossCents: 10_000, unknownCount: 1 });
    expect(isGrossMissing(total)).toBe(false);
  });

  it('groups by employer, those that end last first', () => {
    const on = (id: string, employerId: string, endDate: string) => ({
      ...contract,
      id,
      employerId,
      endDate,
    });
    const payments = listPayments(
      [on('1', 'a', '2026-06-01'), on('2', 'b', '2026-06-02'), on('3', 'a', '2026-06-03')],
      '2026-06-10',
    );
    const groups = groupByEmployer(payments).map((group) => [
      group.employerId,
      group.payments.map((one) => one.contract.id),
    ]);
    expect(groups).toEqual([
      ['a', ['3', '1']],
      ['b', ['2']],
    ]);
  });
});
