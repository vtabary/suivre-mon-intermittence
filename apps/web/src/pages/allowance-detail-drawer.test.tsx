import type { Contract, CreditedPeriod, Entitlement, Profile } from '@smi/schemas';
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AllowanceSection } from '@/components/allowance-section';
import { contractsQuery } from '@/lib/contracts';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { today, toCivilDate } from '@/lib/date';
import { entitlementsQuery } from '@/lib/entitlements';
import { profileQuery } from '@/lib/profile';
import { createQueryClient } from '@/lib/query-client';
import { useProgress } from '@/lib/use-progress';
import { AllowanceDetailDrawer } from './allowance-detail-drawer';

const shiftDay = (date: string, count: number) => {
  const day = new Date(`${date}T12:00:00`);
  day.setDate(day.getDate() + count);
  return toCivilDate(day);
};

/** Contract of annexe 8 that ended some days ago. */
const contract = (
  daysAgo: number,
  hours: number,
  grossCents: number | null,
  length = 1,
): Contract => {
  const end = shiftDay(today(), -daysAgo);
  const date = shiftDay(end, 1 - length);
  return {
    id: `c${String(daysAgo)}`,
    employerId: 'a',
    label: '',
    annexe: '8',
    status: 'signed',
    startDate: date,
    endDate: end,
    createdAt: `${date}T10:00:00.000Z`,
    paidOn: null,
    entries: [
      { id: `e${String(daysAgo)}`, date, basis: 'hours', hours, rehearsal: false, grossCents },
    ],
  };
};

interface Entered {
  contracts: Contract[];
  periods?: CreditedPeriod[];
  entitlements?: Entitlement[];
  profile?: Partial<Profile>;
}

function Section() {
  const { data } = useProgress();
  return data && <AllowanceSection data={data} />;
}

/** Shows the home section and its drawer from what was entered, without any request. */
function show({ contracts, periods = [], entitlements = [], profile = {} }: Entered) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { staleTime: Infinity } });
  client.setQueryData(contractsQuery.queryKey, contracts);
  client.setQueryData(creditedPeriodsQuery.queryKey, periods);
  client.setQueryData(entitlementsQuery.queryKey, entitlements);
  client.setQueryData(profileQuery.queryKey, {
    birthDate: null,
    alsaceMoselle: false,
    csgRate: 'standard',
    ...profile,
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Section />
        <AllowanceDetailDrawer />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const section = () =>
  screen.getByRole('region', { name: 'Allocation journalière estimée', hidden: true }).textContent;
const drawer = () => screen.getByRole('dialog', { name: 'Calcul de l’allocation' }).textContent;

describe('allowance', () => {
  it('asks for the gross amounts when there is none', () => {
    show({ contracts: [contract(20, 8, null)] });
    expect(section()).toContain('Indiquez le brut de vos dates');
    expect(drawer()).toContain('Indiquez le brut de vos contrats');
  });

  it('shows nothing on the home page without a contract', () => {
    show({ contracts: [] });
    expect(screen.queryByText('Allocation journalière estimée')).toBeNull();
  });

  it('is provisional while hours are missing, and raised to the floor', () => {
    show({ contracts: [contract(20, 8, 10_000), contract(10, 8, null)] });
    expect(section()).toContain('Provisoire');
    expect(section()).toMatch(/il manque 491\sh sur 507\sh/);
    expect(section()).toMatch(/1\sdate n’a pas de brut/);
    expect(drawer()).toContain('relevé au plancher de l’annexe 8');
  });

  it('explains the caps and the absences', () => {
    // 150 hours a month over four months, paid well over the ceiling of the contributions.
    const contracts = [20, 60, 100, 140].map((daysAgo) => contract(daysAgo, 150, 900_000));
    const maternity = {
      id: 'm',
      kind: 'maternity',
      startDate: shiftDay(today(), -210),
      endDate: shiftDay(today(), -201),
      hours: null,
    } as const;
    show({ contracts, periods: [maternity] });
    expect(section()).toContain('Pour un droit examiné le');
    expect(section()).not.toContain('Provisoire');
    expect(drawer()).toMatch(/36\s000,00\s€ saisis/);
    expect(drawer()).toMatch(/10\sjours sont retirés de la moyenne/);
  });

  it('explains the days without allowance', () => {
    // 72 days of work: 7,5 days of paid leave.
    const contracts = [20, 60, 100, 140].map((daysAgo) => contract(daysAgo, 150, 1_500_000, 30));
    const teaching = { ...contract(30, 2, null), annexe: 'teaching' as const };
    show({ contracts: [...contracts, teaching] });
    expect(section()).toMatch(
      /7\sjours d’attente, puis 7\sjours de franchise congés payés et \d+\sjours de franchise salaires/,
    );
    expect(drawer()).toMatch(/Délai d’attente7\sjours/);
    expect(drawer()).toMatch(/2\sjours par mois pendant 3\smois, puis 1\sjour le mois suivant/);
    expect(drawer()).toMatch(/72\sjours travaillés/);
    expect(drawer()).toMatch(/1\sdate n’a pas de brut, tous régimes confondus/);
  });

  it('is not sure of the waiting period after other rights', () => {
    const rights = {
      id: 'r',
      annexe: '8',
      contractEndDate: shiftDay(today(), -300),
      anniversaryDate: shiftDay(today(), 65),
      dailyAllowanceCents: null,
      paidLeaveWaitingDays: null,
      salaryWaitingDays: null,
      remainingDays: null,
      remainingOn: null,
    } as const;
    show({ contracts: [contract(20, 8, 10_000)], entitlements: [rights] });
    expect(section()).toMatch(/7\sjours d’attente au plus\./);
    expect(drawer()).toMatch(/Délai d’attente7\sjours au plus/);
  });

  it('shows the local scheme when it is due', () => {
    // High enough for the threshold not to cancel the deductions.
    const contracts = [20, 60, 100, 140].map((daysAgo) => contract(daysAgo, 150, 1_500_000, 30));
    show({ contracts, profile: { alsaceMoselle: true } });
    expect(drawer()).toMatch(/Régime local d’Alsace-Moselle−\s0,\d\d\s€/);
  });
});
