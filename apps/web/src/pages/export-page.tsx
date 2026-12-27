import {
  annexeSchema,
  contractDateMax,
  contractDateMin,
  type Contract,
  type Employer,
} from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftIcon, DownloadIcon } from 'lucide-react';
import { useState } from 'react';
import { ButtonLink } from '@/components/button-link';
import { DateField } from '@/components/date-field';
import { FormError, SelectField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { annexeLabels, contractsPage, contractsPath, contractsQuery } from '@/lib/contracts';
import { today } from '@/lib/date';
import { downloadText } from '@/lib/download';
import { employersQuery } from '@/lib/employers';
import { exportEntries, exportFileName } from '@/lib/export';
import {
  describeTotal,
  filterEntries,
  listEntries,
  paymentStateLabels,
  sumUp,
  type EntryFilter,
  type PaymentState,
} from '@/lib/payments';

/** Saves the dates as a file for a spreadsheet. */
export function ExportPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const error = contracts.error ?? employers.error;
  return (
    <Page title="Exporter les dates" parent={contractsPage}>
      <div className="grid gap-6">
        <ButtonLink variant="outline" size="lg" className="justify-self-start" to={contractsPath}>
          <ArrowLeftIcon />
          Retour aux contrats
        </ButtonLink>
        {error && <FormError>{describeError(error)}</FormError>}
        {contracts.data && employers.data ? (
          <Card>
            <CardContent>
              <ExportForm contracts={contracts.data} employers={employers.data} />
            </CardContent>
          </Card>
        ) : (
          !error && <Loading />
        )}
      </div>
    </Page>
  );
}

const states: PaymentState[] = ['late', 'upcoming', 'paid'];

function ExportForm({ contracts, employers }: { contracts: Contract[]; employers: Employer[] }) {
  const [filter, setFilter] = useState<EntryFilter>({});
  const change = (criterion: EntryFilter) => {
    setFilter((current) => ({ ...current, ...criterion }));
  };
  const found = filterEntries(listEntries(contracts, today()), filter);

  return (
    // An incomplete date prevents the submission, instead of being taken for a missing bound.
    <form
      aria-label="Exporter les dates"
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        downloadText(
          exportFileName(filter),
          'text/csv;charset=utf-8',
          exportEntries(found, employers),
        );
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <DateField
          label="À partir du"
          min={contractDateMin}
          max={contractDateMax}
          required={false}
          value={filter.from ?? ''}
          onChange={(date) => {
            change({ from: date || undefined });
          }}
        />
        <DateField
          label="Jusqu’au"
          min={contractDateMin}
          max={contractDateMax}
          required={false}
          value={filter.to ?? ''}
          onChange={(date) => {
            change({ to: date || undefined });
          }}
        />
        <SelectField
          label="Employeur"
          required={false}
          value={filter.employerId ?? ''}
          options={[['', 'Tous'], ...employers.map(({ id, name }): [string, string] => [id, name])]}
          onValueChange={(value) => {
            change({ employerId: value || undefined });
          }}
        />
        <SelectField
          label="Annexe"
          required={false}
          value={filter.annexe ?? ''}
          options={[
            ['', 'Toutes'],
            ...annexeSchema.options.map((one): [string, string] => [one, annexeLabels[one]]),
          ]}
          onValueChange={(value) => {
            change({ annexe: annexeSchema.safeParse(value).data });
          }}
        />
        <SelectField
          label="Paiement"
          required={false}
          value={filter.state ?? ''}
          options={[
            ['', 'Toutes'],
            ...states.map((one): [string, string] => [one, paymentStateLabels[one]]),
          ]}
          onValueChange={(value) => {
            change({ state: states.find((one) => one === value) });
          }}
        />
      </div>
      <p role="status" className="text-sm font-medium">
        {found.length === 0 ? 'Aucune date à exporter.' : describeTotal(sumUp(found))}
      </p>
      <Button type="submit" size="lg" className="justify-self-start" disabled={found.length === 0}>
        <DownloadIcon />
        Télécharger le fichier CSV
      </Button>
      <p className="text-sm text-muted-foreground">
        Le fichier s’ouvre avec LibreOffice ou Excel. Un cachet y compte pour 12 h. Les heures sont
        celles saisies, avant les plafonds appliqués par France Travail.
      </p>
    </form>
  );
}
