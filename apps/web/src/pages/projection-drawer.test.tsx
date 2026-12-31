import type { Contract, CreditedPeriod, Entitlement } from '@smi/schemas';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MonthAllowanceSection } from '@/components/month-allowance-section';
import { contractsQuery } from '@/lib/contracts';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { entitlementsQuery } from '@/lib/entitlements';
import { profileQuery } from '@/lib/profile';
import { createQueryClient } from '@/lib/query-client';
import { useProgress } from '@/lib/use-progress';
import { EntitlementsPage } from './entitlements-page';
import { ProjectionDrawer } from './projection-drawer';

const rights: Entitlement = {
  id: 'r',
  annexe: '8',
  contractEndDate: '2025-12-31',
  anniversaryDate: '2026-12-31',
  dailyAllowanceCents: 14_000,
  paidLeaveWaitingDays: 0,
  salaryWaitingDays: 0,
  remainingDays: null,
  remainingOn: null,
};

const contract = (hours: number, grossCents: number | null): Contract => ({
  id: 'c',
  employerId: 'a',
  label: '',
  annexe: '8',
  status: 'signed',
  startDate: '2026-04-01',
  endDate: '2026-04-15',
  createdAt: '2026-04-01T10:00:00.000Z',
  paidOn: null,
  entries: [{ id: 'e', date: '2026-04-01', basis: 'hours', hours, rehearsal: false, grossCents }],
});

interface Entered {
  entitlement?: Partial<Entitlement>;
  contracts?: Contract[];
  periods?: CreditedPeriod[];
}

function HomeSection() {
  const { data } = useProgress();
  return data && <MonthAllowanceSection data={data} />;
}

/** Shows the page of the rights, the section of the home page and the drawer from what was entered, without any request. */
function show({ entitlement = {}, contracts = [], periods = [] }: Entered) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { staleTime: Infinity } });
  client.setQueryData(contractsQuery.queryKey, contracts);
  client.setQueryData(creditedPeriodsQuery.queryKey, periods);
  client.setQueryData(entitlementsQuery.queryKey, [{ ...rights, ...entitlement }]);
  client.setQueryData(profileQuery.queryKey, {
    birthDate: null,
    alsaceMoselle: false,
    csgRate: 'exempt',
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <EntitlementsPage />
        <HomeSection />
        <ProjectionDrawer parent="/" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// The spaces that never break are read as the others.
const read = (element: HTMLElement) => element.textContent.replace(/\s+/g, ' ');
const panel = () => read(screen.getByRole('region', { name: 'Droit en cours', hidden: true }));
const home = () =>
  read(screen.getByRole('region', { name: /^Allocation estimée pour/, hidden: true }));
const drawer = () => read(screen.getByRole('dialog', { name: 'Allocation mois par mois' }));

describe('monthly projection', () => {
  beforeEach(() => {
    // Only the date: the components rely on real timers.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-20T12:00:00') });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks for the daily allowance', () => {
    show({ entitlement: { dailyAllowanceCents: null } });
    expect(panel()).toContain('Indiquez l’allocation journalière');
    expect(panel()).not.toContain('mois par mois');
    expect(home()).toContain('Compléter votre droit');
    expect(drawer()).toContain('Saisissez votre droit en cours');
  });

  it('explains the current month, and sums it up with the rights', () => {
    // 80 hours, and wages that leave 559.52 € under the ceiling of 2026: 4 725,90 €.
    show({ contracts: [contract(80, 416_638)] });
    expect(panel()).toMatch(
      /Estimation pour avril : 4 jours indemnisés, 559,52\s€ net, avant impôt\./,
    );
    expect(home()).toContain('Allocation estimée pour avril');
    expect(home()).toContain('559,52 € net559,52 € brut, 4 jours indemnisés');
    expect(home()).not.toContain('pas de brut');
    expect(drawer()).toContain('Droit du 1 janv. 2026 au 31 déc. 2026');
    expect(drawer()).toMatch(/Travail− 14 jours/);
    expect(drawer()).toContain('80 h ÷ 8 × 1,4 = 14, arrondi');
    expect(drawer()).toMatch(/Plafond de cumul− 12 jours/);
    expect(drawer()).toMatch(/118 % du plafond mensuel/);
    expect(drawer()).toMatch(/Jours indemnisés4 jours/);
    // The other months stay folded.
    expect(drawer()).toMatch(/mai 2026/i);
    expect(drawer()).not.toContain('Délai d’attente−');
    expect(drawer()).not.toContain('n’est pas renseignée');
    expect(drawer()).toContain('seul France Travail fait foi');
  });

  it('tells when the work or the wages leave nothing to pay', () => {
    show({ contracts: [contract(208, null)] });
    expect(panel()).toContain('Estimation pour avril : aucun jour indemnisé.');
    expect(home()).toContain('aucun jour indemnisé');
    expect(home()).toContain('1 date n’a pas de brut ce mois-ci');
    expect(drawer()).toContain('soit 26 journées de 8 h ou plus : rien n’est versé');
    expect(drawer()).toContain('1 date n’a pas de brut et compte pour 0 €');
  });

  it('tells when the wages alone reach the ceiling', () => {
    show({ contracts: [contract(8, 500_000)] });
    expect(drawer()).toContain('Les salaires suffisent à l’atteindre');
  });

  it('shows the absences and the days withheld in the month', () => {
    show({
      entitlement: {
        contractEndDate: '2026-03-31',
        anniversaryDate: '2026-04-30',
        paidLeaveWaitingDays: 6,
        salaryWaitingDays: 3,
        remainingDays: null,
        remainingOn: null,
      },
      periods: [
        {
          id: 'p',
          kind: 'sickness',
          startDate: '2026-04-10',
          endDate: '2026-04-12',
          hours: null,
        },
      ],
    });
    expect(drawer()).toMatch(/Absences− 3 jours/);
    expect(drawer()).toMatch(/Délai d’attente− 7 jours/);
    expect(drawer()).toMatch(/Franchise congés payés− 2 jours/);
    expect(drawer()).toMatch(/Franchise salaires− 3 jours/);
    expect(drawer()).toMatch(/Jours indemnisés15 jours/);
    expect(drawer()).toContain('4 jours de franchise ne pourraient pas être retirés');
  });

  it('tells on the home page why there is no allowance this month', () => {
    show({ entitlement: { contractEndDate: '2025-03-31', anniversaryDate: '2026-03-31' } });
    expect(home()).toContain('Aucun droit en cours');
    cleanup();
    show({ entitlement: { contractEndDate: '2026-04-30', anniversaryDate: '2027-04-30' } });
    expect(home()).toContain('votre droit commence le mois prochain');
  });

  it('warns about what is not known', () => {
    show({ entitlement: { anniversaryDate: '2028-01-31', salaryWaitingDays: null } });
    expect(drawer()).toContain('Une franchise de ce droit n’est pas renseignée');
    expect(drawer()).toContain('Les montants postérieurs à 2027');
  });
});
