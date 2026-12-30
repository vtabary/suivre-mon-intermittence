import type { Contract } from '@smi/schemas';
import { render, screen, within } from '@testing-library/react';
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
  paidOn: '2026-07-05',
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
      paidOn: null,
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
      'lun. 1 juin 2026 1 cachet 150,50 € Payée le 05/07/2026',
      'mar. 2 juin 2026 7,5 h · répétition brut à compléter À payer',
    ]);
    await userEvent.click(toggle);
    expect(screen.queryByRole('list', { name: 'Dates du contrat' })).toBeNull();
  });

  it('asks nothing for a contract that is not signed', async () => {
    await userEvent.click(show({ ...contract, status: 'pending' }));
    expect(dates()[1]).not.toContain('À payer');
  });
});
