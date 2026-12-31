import type { Contract, Entitlement } from '@smi/schemas';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { MonthAllowanceSection } from '@/components/month-allowance-section';
import { contractsQuery } from '@/lib/contracts';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { entitlementsQuery } from '@/lib/entitlements';
import { profileQuery } from '@/lib/profile';
import { createQueryClient } from '@/lib/query-client';
import { useProgress } from '@/lib/use-progress';
import { EntitlementsPage } from './entitlements-page';
import { ProjectionDrawer } from './projection-drawer';

// Only the date is frozen.
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T12:00:00') });

const general: Entitlement = {
  id: 'g',
  annexe: 'general',
  contractEndDate: '2026-06-14',
  anniversaryDate: '2027-04-10',
  dailyAllowanceCents: 3000,
  paidLeaveWaitingDays: null,
  salaryWaitingDays: null,
  remainingDays: 100,
  remainingOn: '2026-12-31',
};

const contract = (date: string, grossCents: number | null): Contract => ({
  id: date,
  employerId: 'a',
  label: '',
  annexe: '8',
  status: 'signed',
  startDate: date,
  endDate: date,
  createdAt: `${date}T10:00:00.000Z`,
  paidOn: null,
  entries: [{ id: date, date, basis: 'hours', hours: 8, rehearsal: false, grossCents }],
});
const december = [contract('2026-12-21', 30_000), contract('2026-12-26', null)];

function HomeSection() {
  const { data } = useProgress();
  return data && <MonthAllowanceSection data={data} />;
}

/** Shows a part of the application from what was entered, without any request. */
function show(shown: ReactNode, contracts: Contract[], changes: Partial<Entitlement> = {}) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { staleTime: Infinity } });
  client.setQueryData(contractsQuery.queryKey, contracts);
  client.setQueryData(creditedPeriodsQuery.queryKey, []);
  client.setQueryData(entitlementsQuery.queryKey, [{ ...general, ...changes }]);
  client.setQueryData(profileQuery.queryKey, {
    birthDate: null,
    alsaceMoselle: false,
    csgRate: 'standard',
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{shown}</MemoryRouter>
    </QueryClientProvider>,
  );
}
const panel = () => within(screen.getByRole('region', { name: 'Droit en cours' }));

describe('monthly allowance of the general scheme', () => {
  const read = (element: HTMLElement) => element.textContent.replace(/\s+/g, ' ');
  const section = () =>
    read(screen.getByRole('region', { name: 'Allocation estimée pour décembre' }));
  const showDrawer = (contracts: Contract[], changes?: Partial<Entitlement>) => {
    show(<ProjectionDrawer parent="/" />, contracts, changes);
    return read(screen.getByRole('dialog', { name: 'Allocation mois par mois' }));
  };

  it('is estimated for the current month, on the home page and with the rights', () => {
    // 300 € take 7 days of 30 € off the 30 of the month. The deductions stop at the threshold.
    show(<HomeSection />, december);
    expect(section()).toContain('690,00 € net690,00 € brut, 23 jours indemnisés');
    expect(section()).toContain('1 date n’a pas de brut ce mois-ci');
    expect(section()).toContain('qui restent dus plus tard');
    expect(screen.getByRole('link', { name: 'Voir l’allocation mois par mois' })).toBeDefined();
    cleanup();
    show(<EntitlementsPage />, december);
    expect(
      panel().getByText(/Estimation pour décembre : 23\sjours indemnisés, 690,00\s€ net/),
    ).toBeDefined();
    expect(panel().getByRole('link', { name: 'Voir l’allocation mois par mois' })).toBeDefined();
  });

  it('is explained month by month', () => {
    const drawer = showDrawer(december);
    expect(drawer).toContain('Droit au chômage jusqu’au 10 avr. 2027 environ');
    expect(drawer).toContain('Jours du mois compris dans le droit30 jours');
    expect(drawer).toContain('Salaires− 7 jours');
    expect(drawer).toContain('70 % de 300,00 € bruts, soit 210,00 €, ÷ 30,00 € par jour');
    expect(drawer).toContain('1 date n’a pas de brut et compte pour 0 €');
    expect(drawer).toContain('Jours indemnisés23 jours');
    expect(drawer).toMatch(/avril 202710 jours · 300,00 € net/i);
    expect(drawer).toContain('ne peuvent pas dépasser ensemble votre ancien salaire mensuel');
    expect(drawer).not.toContain('Délai d’attente');
  });

  it('is nothing when the wages take every day', () => {
    const drawer = showDrawer([contract('2026-12-21', 300_000)], { remainingDays: 700 });
    expect(drawer).toContain('Salaires− 30 jours');
    expect(drawer).toContain('rien n’est versé pour ce mois');
    expect(drawer).toContain('ne sont pas encore connus');
  });

  it('is nothing before the rights, or once no day is left', () => {
    show(<HomeSection />, [], { remainingDays: 0, remainingOn: '2026-11-30' });
    expect(section()).toContain('il ne reste plus de jours à verser');
    cleanup();
    show(<HomeSection />, [], { contractEndDate: '2026-12-31' });
    expect(section()).toContain('votre droit commence le mois prochain');
  });

  it('asks for the daily allowance', () => {
    show(<HomeSection />, [], { dailyAllowanceCents: null });
    expect(section()).toContain('Compléter votre droit');
    cleanup();
    show(<EntitlementsPage />, [], { dailyAllowanceCents: null });
    expect(panel().queryByRole('link', { name: /mois par mois/ })).toBeNull();
    cleanup();
    expect(showDrawer([], { dailyAllowanceCents: null })).toContain('Saisissez votre droit');
  });
});
