import type { Contract } from '@smi/schemas';
import { describe, expect, it } from 'vitest';
import {
  filterContracts,
  isFiltering,
  periodOfMonth,
  readFilter,
  type ContractFilter,
} from '@/lib/contract-filter';

const contract: Contract = {
  id: 'june',
  employerId: 'a',
  label: 'L’École des femmes',
  annexe: '10',
  status: 'signed',
  startDate: '2026-06-10',
  endDate: '2026-06-20',
  createdAt: '2026-12-23T10:00:00.000Z',
  entries: [],
};
const contracts: Contract[] = [
  contract,
  {
    ...contract,
    id: 'july',
    employerId: 'b',
    label: '',
    annexe: '8',
    status: 'pending',
    startDate: '2026-07-01',
    endDate: '2026-07-01',
  },
];

describe('filterContracts', () => {
  it.each<[string, ContractFilter, string[]]>([
    ['no criterion', {}, ['june', 'july']],
    ['the employer', { employerId: 'a' }, ['june']],
    ['a part of the label', { label: 'des fem' }, ['june']],
    ['the label without its accents and case', { label: "l'ecole" }, ['june']],
    ['a label that no contract has', { label: 'Avare' }, []],
    ['the annexe', { annexe: '8' }, ['july']],
    ['the status of a contract that is over', { status: 'finished' }, ['june']],
    ['the status of a contract that is not over', { status: 'signed' }, []],
    ['the status', { status: 'pending' }, ['july']],
    ['every criterion at once', { employerId: 'a', status: 'pending' }, []],
    ['a period that starts on the last day', { from: '2026-06-20' }, ['june', 'july']],
    ['a period that starts after the last day', { from: '2026-06-21' }, ['july']],
    ['a period that ends on the first day', { to: '2026-06-10' }, ['june']],
    ['a period that ends before the first day', { to: '2026-06-09' }, []],
    ['a period inside the contract', { from: '2026-06-12', to: '2026-06-13' }, ['june']],
    ['a period between the contracts', { from: '2026-06-21', to: '2026-06-30' }, []],
  ])('applies %s', (_, filter, ids) => {
    expect(filterContracts(contracts, filter, '2026-06-21').map(({ id }) => id)).toEqual(ids);
  });
});

describe('periodOfMonth', () => {
  it.each([
    ['2026-12', '2026-12-31'],
    ['2026-02', '2026-02-28'],
    ['2028-02', '2028-02-29'],
  ])('ends %s on %s', (month, to) => {
    expect(periodOfMonth(month)).toEqual({ from: `${month}-01`, to });
  });
});

describe('readFilter', () => {
  const employers = [{ id: 'a', name: 'Théâtre', siret: null }];
  const read = (search: string) => readFilter(new URLSearchParams(search), employers);

  it('reads every criterion', () => {
    expect(
      read('employeur=a&libelle=+avare+&du=2026-06-01&au=2026-06-30&annexe=10&statut=pending'),
    ).toEqual({
      employerId: 'a',
      label: 'avare',
      from: '2026-06-01',
      to: '2026-06-30',
      annexe: '10',
      status: 'pending',
    });
  });

  it('ignores those that are not valid', () => {
    const filter = read('employeur=z&libelle=+&du=2026-02-30&au=&annexe=9&statut=autre');
    expect(isFiltering(filter)).toBe(false);
  });
});
