import { ArrowLeftIcon, CheckIcon, Undo2Icon } from 'lucide-react';
import { ButtonLink } from '@/components/button-link';
import { PaymentBadge } from '@/components/contract-badges';
import { DateField } from '@/components/date-field';
import { FormError, SelectField } from '@/components/form';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import {
  contractsPage,
  contractsPath,
  contractsQuery,
  summarize,
  summarizeWork,
} from '@/lib/contracts';
import { formatDay, today, writeDate } from '@/lib/date';
import { employersQuery } from '@/lib/employers';
import {
  describeGross,
  describeTotal,
  filterEntries,
  isPaymentShown,
  listLate,
  listEntries,
  paymentStateLabels,
  savePayment,
  plural,
  sumUp,
  type PaymentState,
  type ContractEntry,
} from '@/lib/payments';
import { contractDateMin, type Contract, type Employer } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

/** Follows what the employers have paid, and what they still have to pay. */
export function PaymentsPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const error = contracts.error ?? employers.error;
  return (
    <Page title="Paiements" parent={contractsPage}>
      <div className="grid gap-6">
        <ButtonLink variant="outline" size="lg" className="justify-self-start" to={contractsPath}>
          <ArrowLeftIcon />
          Retour aux contrats
        </ButtonLink>
        {error && <FormError>{describeError(error)}</FormError>}
        {contracts.data && employers.data ? (
          <Payments contracts={contracts.data} employers={employers.data} />
        ) : (
          !error && <Loading />
        )}
      </div>
    </Page>
  );
}

function Payments({ contracts, employers }: { contracts: Contract[]; employers: Employer[] }) {
  const entries = listEntries(contracts, today());
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucune date pour le moment.</p>;
  }
  return (
    <>
      <LateCard entries={entries} employers={employers} />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Dates</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EntryList entries={entries} employers={employers} />
        </CardContent>
      </Card>
    </>
  );
}

interface LateCardProps {
  entries: ContractEntry[];
  employers: Employer[];
}

/** Total of what is late, which unfolds into the share of each employer. */
function LateCard({ entries, employers }: LateCardProps) {
  const late = filterEntries(entries, { state: 'late' });
  if (late.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Reste à payer</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Aucun contrat passé ne reste à payer.</p>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardContent>
        <Accordion>
          <AccordionItem>
            <AccordionTrigger className="min-h-11 items-center gap-4 py-0">
              <span className="grid min-w-0 gap-1">
                <span className="text-base font-semibold">Reste à payer</span>
                <span className="font-normal">
                  {summarizeWork(late.map(({ entry }) => entry))} · {describeGross(sumUp(late))}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="mt-4 grid gap-4 border-t pt-4 pb-0 [&_p:not(:last-child)]:mb-0">
              <ul aria-label="Reste à payer par employeur" className="divide-y">
                {listLate(entries, employers).map(({ employer, total }) => (
                  <li key={employer.id} className="grid gap-1 py-3 first:pt-0 last:pb-0">
                    <p className="font-medium break-words">{employer.name}</p>
                    <p>{describeTotal(total)}</p>
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground">
                Seuls les contrats passés sont comptés. Ces montants sont bruts : la somme versée
                (net après impôts) est plus faible.
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}

const params = { state: 'paiement', employerId: 'employeur' };

/** Values of the filter in the address of the page. Without any, only what is late is shown. */
const states = new Map<string, PaymentState | undefined>([
  ['', 'late'],
  ['a-venir', 'upcoming'],
  ['payees', 'paid'],
  ['toutes', undefined],
]);

function EntryList({ entries, employers }: { entries: ContractEntry[]; employers: Employer[] }) {
  const client = useQueryClient();
  const [search, setSearch] = useSearchParams();
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [paidOn, setPaidOn] = useState(today);

  const stateParam = search.get(params.state) ?? '';
  const stateValue = states.has(stateParam) ? stateParam : '';
  const employerId = employers.find(({ id }) => id === search.get(params.employerId))?.id;
  const shown = filterEntries(entries, { employerId, state: states.get(stateValue) });
  // What the filter hides is never changed.
  const selected = shown.filter(({ entry }) => selectedIds.has(entry.id));
  const names = new Map(employers.map(({ id, name }) => [id, name]));

  const { mutate, reset, isPending, error, data } = useMutation({
    mutationFn: async (date: string | null) => {
      await savePayment({ entryIds: selected.map(({ entry }) => entry.id), paidOn: date });
      return { count: selected.length, paidOn: date };
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
      setSelectedIds(new Set());
    },
  });
  const select = (ids: Iterable<string>) => {
    reset();
    setSelectedIds(new Set(ids));
  };
  const filter = (name: string, value: string) => {
    const changed = new URLSearchParams(search);
    if (value === '') changed.delete(name);
    else changed.set(name, value);
    setSearch(changed, { replace: true, preventScrollReset: true });
    select([]);
  };

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label="Paiement"
          required={false}
          value={stateValue}
          options={[
            ['', paymentStateLabels.late],
            ['a-venir', paymentStateLabels.upcoming],
            ['payees', paymentStateLabels.paid],
            ['toutes', 'Toutes'],
          ]}
          onValueChange={(value) => {
            filter(params.state, value);
          }}
        />
        <SelectField
          label="Employeur"
          required={false}
          value={employerId ?? ''}
          options={[['', 'Tous'], ...employers.map(({ id, name }): [string, string] => [id, name])]}
          onValueChange={(value) => {
            filter(params.employerId, value);
          }}
        />
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune date ne correspond à ces filtres.</p>
      ) : (
        <form
          aria-label="Enregistrer un paiement"
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            mutate(paidOn);
          }}
        >
          <div>
            <label className="flex min-h-11 items-center gap-3 border-b text-sm font-medium">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                checked={selected.length === shown.length}
                ref={(box) => {
                  if (box) {
                    box.indeterminate = selected.length > 0 && selected.length < shown.length;
                  }
                }}
                disabled={isPending}
                onChange={(event) => {
                  select(event.target.checked ? shown.map(({ entry }) => entry.id) : []);
                }}
              />
              Tout sélectionner
            </label>
            <ul aria-label="Dates" className="divide-y">
              {shown.map(({ entry, contract, state }) => (
                <li key={entry.id}>
                  <label className="flex items-start gap-3 py-3">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-5 shrink-0 accent-primary"
                      checked={selectedIds.has(entry.id)}
                      disabled={isPending}
                      onChange={(event) => {
                        const ids = new Set(selected.map((one) => one.entry.id));
                        if (event.target.checked) ids.add(entry.id);
                        else ids.delete(entry.id);
                        select(ids);
                      }}
                    />
                    <span className="grid min-w-0 gap-1 text-sm">
                      <span className="font-medium">{formatDay(entry.date)}</span>
                      <span className="break-words">
                        {[names.get(contract.employerId) ?? 'Employeur inconnu', contract.label]
                          .filter((text) => text !== '')
                          .join(' · ')}
                      </span>
                      <span className="text-muted-foreground">{summarize([entry])}</span>
                      {isPaymentShown(contract, state) && (
                        <PaymentBadge
                          state={state}
                          paidLabel={`Payée le ${writeDate(entry.paidOn ?? '')}`}
                        />
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {shown.some(({ contract, state }) => !isPaymentShown(contract, state)) && (
              <p className="border-t pt-3 text-sm text-muted-foreground">
                « À payer » n’est pas indiqué pour les contrats en attente de signature.
              </p>
            )}
          </div>
          <div className="grid max-w-md gap-5">
            <p className="text-sm font-medium">
              {selected.length === 0
                ? 'Sélectionnez les dates concernées par le paiement.'
                : `Sélection : ${describeTotal(sumUp(selected))}`}
            </p>
            <DateField
              label="Payées le"
              min={contractDateMin}
              max={today()}
              value={paidOn}
              onChange={setPaidOn}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="lg" disabled={selected.length === 0 || isPending}>
                <CheckIcon />
                Marquer comme payées
              </Button>
              {selected.some(({ entry }) => entry.paidOn !== null) && (
                <Button
                  type="button"
                  variant="destructive"
                  size="lg"
                  disabled={isPending}
                  onClick={() => {
                    mutate(null);
                  }}
                >
                  <Undo2Icon />
                  Remettre à payer
                </Button>
              )}
            </div>
          </div>
        </form>
      )}
      {error && <FormError>{describeError(error)}</FormError>}
      <p role="status" className="text-sm font-medium empty:hidden">
        {data && describeChange(data.count, data.paidOn)}
      </p>
    </div>
  );
}

const describeChange = (count: number, paidOn: string | null) =>
  paidOn === null
    ? `${plural(count, 'date remise', 'dates remises')} à payer.`
    : `${plural(count, 'date marquée payée', 'dates marquées payées')} le ${writeDate(paidOn)}.`;
