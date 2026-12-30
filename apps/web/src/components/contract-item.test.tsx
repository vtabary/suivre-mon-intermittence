import type { Contract } from '@smi/schemas';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ContractItem } from '@/components/contract-item';

const entry = {
  id: 'e1',
  date: '2026-06-01',
  basis: 'day',
  hours: null,
  rehearsal: false,
  grossCents: 15_050,
} as const;
const contract: Contract = {
  id: 'c1',
  employerId: 'a',
  label: '',
  annexe: '10',
  status: 'signed',
  startDate: '2026-06-01',
  endDate: '2026-06-02',
  createdAt: '2026-06-01T10:00:00.000Z',
  paidOn: null,
  entries: [
    entry,
    {
      ...entry,
      id: 'e2',
      date: '2026-06-02',
      basis: 'hours',
      hours: 7.5,
      rehearsal: true,
      grossCents: null,
    },
  ],
};

const show = (shown: Contract) => {
  render(
    <MemoryRouter>
      <ul>
        <ContractItem
          contract={shown}
          names={new Map([['a', 'Théâtre']])}
          search=""
          scrollKey="list"
          today="2026-08-01"
        />
      </ul>
    </MemoryRouter>,
  );
  return screen.getByRole('button', { name: /^Dates du contrat : Théâtre/ });
};
const dates = () =>
  within(screen.getByRole('list', { name: 'Dates du contrat' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent.replace(/\s+/g, ' ').trim());

describe('ContractItem', () => {
  it('unfolds the dates, then folds them', async () => {
    const toggle = show(contract);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(dates()).toEqual([
      'lun. 1 juin 2026 1 cachet 150,50 €',
      'mar. 2 juin 2026 7,5 h · répétition brut à compléter',
    ]);
    await userEvent.click(toggle);
    expect(screen.queryByRole('list', { name: 'Dates du contrat' })).toBeNull();
  });

  it('asks nothing for a contract that is not signed', () => {
    show(contract);
    expect(screen.getByText('À payer')).toBeDefined();
    cleanup();
    show({ ...contract, status: 'pending' });
    expect(screen.queryByText('À payer')).toBeNull();
  });
});
