import type { Contract, Entitlement } from '@smi/schemas';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { EntitlementForm } from '@/components/entitlement-form';
import { MonthAllowanceSection } from '@/components/month-allowance-section';
import { ProgressPanel } from '@/components/progress-panel';
import { TodoSection } from '@/components/todo-section';
import { contractsQuery } from '@/lib/contracts';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { today, toCivilDate } from '@/lib/date';
import { anniversaryOfRights, entitlementsQuery, isOutdated } from '@/lib/entitlements';
import { profileQuery } from '@/lib/profile';
import { formatDate } from '@/lib/progress';
import { createQueryClient } from '@/lib/query-client';
import { useProgress } from '@/lib/use-progress';
import { EntitlementsPage } from './entitlements-page';

// The caps depend on the days of the month that are covered. Only the date is frozen.
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T12:00:00') });

const shiftDay = (count: number) => {
  const day = new Date(`${today()}T12:00:00`);
  day.setDate(day.getDate() + count);
  return toCivilDate(day);
};

const general: Entitlement = {
  id: 'g',
  annexe: 'general',
  contractEndDate: shiftDay(-200),
  anniversaryDate: shiftDay(300),
  dailyAllowanceCents: 3000,
  paidLeaveWaitingDays: null,
  salaryWaitingDays: null,
  remainingDays: 100,
  remainingOn: '2026-12-31',
};

/** Contract of annexe 8, of 150 hours, that ends in some days. */
const contract = (inDays: number, grossCents: number | null = 300_000): Contract => {
  const date = shiftDay(inDays);
  return {
    id: `c${String(inDays)}`,
    employerId: 'a',
    label: '',
    annexe: '8',
    status: 'signed',
    startDate: date,
    endDate: date,
    createdAt: `${date}T10:00:00.000Z`,
    paidOn: null,
    entries: [
      { id: `e${String(inDays)}`, date, basis: 'hours', hours: 150, rehearsal: false, grossCents },
    ],
  };
};
const past = [-160, -120, -80].map((inDays) => contract(inDays));

function Home() {
  const { data } = useProgress();
  return (
    data && (
      <>
        <ProgressPanel data={data} />
        <TodoSection data={data} employers={[]} />
        <MonthAllowanceSection data={data} />
      </>
    )
  );
}

function createClient(contracts: Contract[], entitlements: Entitlement[]) {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { staleTime: Infinity } });
  client.setQueryData(contractsQuery.queryKey, contracts);
  client.setQueryData(creditedPeriodsQuery.queryKey, []);
  client.setQueryData(entitlementsQuery.queryKey, entitlements);
  client.setQueryData(profileQuery.queryKey, {
    birthDate: null,
    alsaceMoselle: false,
    csgRate: 'standard',
  });
  return client;
}

/** Shows the page of the rights, or the home page, without any request. */
function show(contracts: Contract[], changes: Partial<Entitlement> = {}, isHome = false) {
  render(
    <QueryClientProvider client={createClient(contracts, [{ ...general, ...changes }])}>
      <MemoryRouter>{isHome ? <Home /> : <EntitlementsPage />}</MemoryRouter>
    </QueryClientProvider>,
  );
}
const panel = () => within(screen.getByRole('region', { name: 'Droit en cours' }));
const title = () => panel().getByText(/^(Droit d’option|Pas besoin)/).textContent;
const heading = () => panel().getByRole('heading').textContent;

describe('rights of the general scheme', () => {
  it('tell from which day the option can be asked for', () => {
    show([...past, contract(20)]);
    expect(title()).toBe(`Droit d’option possible à partir du ${formatDate(shiftDay(21))}`);
    // 100 days of 30 € until then: the contract takes the whole month off.
    expect(panel().getByText(/pour 3\s900,00\s€ exigés/)).toBeDefined();
    expect(panel().getByText(/Encore 100\sjours à verser/)).toBeDefined();
    expect(panel().getByRole('img', { name: /^200\sjours écoulés sur/ })).toBeDefined();
  });

  it('allow it today once the hours are done', () => {
    show([...past, contract(-10)], { dailyAllowanceCents: 1900 });
    expect(title()).toBe('Droit d’option possible dès aujourd’hui');
    // The amounts are not compared.
    expect(panel().queryByText(/exigés/)).toBeNull();
  });

  it('tell what is missing', () => {
    show(past);
    // The period ends on 12 October, whose cap is 120 h.
    expect(title()).toMatch(/il manque encore 87\sh/);
  });

  it('ask for the amounts, and warn when they are too low', () => {
    show([...past, contract(-10)], { dailyAllowanceCents: null });
    expect(title()).toContain('montant à vérifier');
    expect(panel().getByText(/pour vérifier le montant/)).toBeDefined();
  });

  it('tell when the amounts are not enough', () => {
    show([...past, contract(-10, null)], { dailyAllowanceCents: 9000, remainingDays: 700 });
    expect(title()).toContain('montant insuffisant');
    expect(panel().getByText(/1\sdate n’a pas de brut/)).toBeDefined();
  });

  it('need no option once no day is left', () => {
    show([...past, contract(20)], { remainingDays: 0 });
    expect(title()).toBe('Pas besoin du droit d’option');
    expect(panel().getByText('Aucun jour restant')).toBeDefined();
  });

  it('are named on the home page, without an anniversary', () => {
    show([...past, contract(20)], {}, true);
    const home = document.body.textContent;
    expect(home).toContain('Droit d’option possible à partir du');
    expect(home).not.toContain('date anniversaire');
    expect(home).toContain('relève du régime général');
    expect(anniversaryOfRights(general)).toBeUndefined();
  });

  it('ask for new figures once their earliest end is over', () => {
    show(past, { anniversaryDate: shiftDay(-1) }, true);
    expect(document.body.textContent).toContain('Mettre à jour vos jours restants');
    cleanup();
    show(past, { anniversaryDate: shiftDay(-1) });
    expect(panel().getByText(/ne sont peut-être plus à jour/)).toBeDefined();
  });

  it('ask for new figures after a month', () => {
    const at = (remainingOn: string) => ({ ...general, remainingOn });
    expect(isOutdated(at('2026-11-30'), '2026-12-30')).toBe(false);
    expect(isOutdated(at('2026-11-30'), '2026-12-31')).toBe(true);
    // February has no 31st day.
    expect(isOutdated(at('2027-01-31'), '2027-02-28')).toBe(false);
    expect(isOutdated(at('2027-01-31'), '2027-03-01')).toBe(true);
    expect(isOutdated({ ...at('2020-01-01'), annexe: '10' }, '2026-12-31')).toBe(false);
    show(past, { remainingOn: '2026-11-15' }, true);
    expect(document.body.textContent).toContain('Ils datent du 15 novembre 2026');
    cleanup();
    show(past, {}, true);
    expect(document.body.textContent).not.toContain('Mettre à jour vos jours restants');
  });

  it('deduct the days paid since they were counted, but not those that work postpones', () => {
    // 30 days of December and none of 31, less 7 for 300 € (70 % of the gross, at 30 € a day).
    show([contract(-10, 30_000)], { remainingOn: '2026-11-30' });
    expect(panel().getByText(/Encore 77\sjours à verser/)).toBeDefined();
    cleanup();
    // Without the allowance, the work cannot be told apart: nothing is deducted.
    show([], { remainingOn: '2026-11-30', dailyAllowanceCents: null });
    expect(panel().getByText(/Encore 100\sjours à verser/)).toBeDefined();
  });

  it('estimate their end from the wages entered since', () => {
    // 700 € a day, signed or not, take 16 days of 30 € off a month (70 % of the gross).
    const pending = { ...contract(20, 70_000), status: 'pending' as const };
    const rights = { anniversaryDate: '2027-04-10' };
    show([...past, pending, contract(40, null)], rights);
    expect(heading()).toBe('Jusqu’au 26 avril 2027 environ');
    expect(panel().getByText(/1\sdate n’a pas de brut/)).toBeDefined();
    cleanup();
    show([...past, pending], rights, true);
    expect(document.body.textContent).toMatch(/Fin de droits au chômage estimée : 26 avr. 2027/);
    // The marker of the gauge, without any pace to follow.
    expect(document.querySelector('[data-slot="elapsed-marker"]')).not.toBeNull();
    expect(document.body.textContent).toMatch(
      // The rights opened less than a year before their end: the hours used before are left out.
      /62 % de la période qui comptera .* \(199\sjours sur 316\)/,
    );
    cleanup();
    show([...past, pending], { ...rights, contractEndDate: '2025-09-26' }, true);
    // From 27 April 2026 to 30 December, out of the 365 days that end on 26 April 2027.
    expect(document.body.textContent).toMatch(/67 % .* \(248\sjours sur 365\)/);
    expect(document.body.textContent).not.toContain('rythme régulier');
    cleanup();
    show([...past, pending], { ...rights, dailyAllowanceCents: null });
    expect(heading()).toBe('Jusqu’au 10 avril 2027 environ');
    expect(panel().getByText(/pour tenir compte de vos jours travaillés/)).toBeDefined();
  });
});

describe('form', () => {
  const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

  it('asks for the days left instead of the waiting days', async () => {
    let sent: unknown;
    const send = (...[, init]: Parameters<typeof fetch>) => {
      sent = JSON.parse(init?.body as string);
      return Promise.resolve(Response.json(general));
    };
    vi.stubGlobal('fetch', send);
    const onClose = vi.fn(() => Promise.resolve());
    render(
      <QueryClientProvider client={createClient([], [])}>
        <EntitlementForm
          entitlement={{ ...general, contractEndDate: '2026-01-10' }}
          onClose={onClose}
        />
      </QueryClientProvider>,
    );
    expect(screen.queryByLabelText(/^Franchise/)).toBeNull();
    const days = field('Jours d’indemnisation restants');
    fireEvent.change(days, { target: { value: '1,5' } });
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(screen.getByRole('alert').textContent).toContain('jours restants');
    fireEvent.change(days, { target: { value: '204' } });
    expect(screen.getByText('Fin de droits au plus tôt : 24 juil. 2027')).toBeDefined();
    // The end of the contract does not change the end of these rights.
    fireEvent.change(field('Fin de contrat retenue'), { target: { value: '2026-01-12' } });
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(sent).toEqual({
      annexe: 'general',
      contractEndDate: '2026-01-12',
      anniversaryDate: '2027-07-24',
      dailyAllowanceCents: 3000,
      paidLeaveWaitingDays: null,
      salaryWaitingDays: null,
      remainingDays: 204,
      remainingOn: '2026-12-31',
    });
  });
});
