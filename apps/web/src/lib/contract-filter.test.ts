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
  entries: [
    {
      id: 'e',
      date: '2026-06-10',
      basis: 'day',
      hours: null,
      rehearsal: false,
      grossCents: null,
      paidOn: null,
    },
  ],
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
  const employers = [
    { id: 'a', name: 'Compagnie', siret: null },
    { id: 'b', name: 'Le Théâtre', siret: null },
  ];
  it.each<[string, ContractFilter, string[]]>([
    ['no criterion', {}, ['june', 'july']],
    ['the employer', { employerId: 'a' }, ['june']],
    ['a part of the label', { text: 'des fem' }, ['june']],
    ['the label without its accents and case', { text: "l'ecole" }, ['june']],
    ['a part of the name of the employer', { text: 'theatre' }, ['july']],
    ['a text that no contract has', { text: 'Avare' }, []],
    ['the annexe', { annexe: '8' }, ['july']],
    ['the status of a contract that is over', { status: 'finished' }, ['june']],
    ['the status of a contract that is not over', { status: 'signed' }, []],
    ['the status', { status: 'pending' }, ['july']],
    ['what remains to be paid', { payment: 'late' }, ['june']],
    ['what is paid', { payment: 'paid' }, []],
    ['every criterion at once', { employerId: 'a', status: 'pending' }, []],
    ['a period that starts on the last day', { from: '2026-06-20' }, ['june', 'july']],
    ['a period that starts after the last day', { from: '2026-06-21' }, ['july']],
    ['a period that ends on the first day', { to: '2026-06-10' }, ['june']],
    ['a period that ends before the first day', { to: '2026-06-09' }, []],
    ['a period inside the contract', { from: '2026-06-12', to: '2026-06-13' }, ['june']],
    ['a period between the contracts', { from: '2026-06-21', to: '2026-06-30' }, []],
  ])('applies %s', (_, filter, ids) => {
    expect(filterContracts(contracts, filter, '2026-06-21', employers).map(({ id }) => id)).toEqual(
      ids,
    );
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
      read(
        'employeur=a&libelle=+avare+&du=2026-06-01&au=2026-06-30&annexe=10&statut=pending&paiement=late',
      ),
    ).toEqual({
      employerId: 'a',
      text: 'avare',
      from: '2026-06-01',
      to: '2026-06-30',
      annexe: '10',
      status: 'pending',
      payment: 'late',
    });
  });

  it('ignores those that are not valid', () => {
    const filter = read('employeur=z&libelle=+&du=2026-02-30&au=&annexe=9&statut=autre&paiement=x');
    expect(isFiltering(filter)).toBe(false);
  });
});
