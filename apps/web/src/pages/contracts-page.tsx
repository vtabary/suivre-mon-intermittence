import type { Contract, Employer } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { DownloadIcon, PencilIcon, UploadIcon, XIcon } from 'lucide-react';
import { useId } from 'react';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router';
import { ActionsMenu } from '@/components/actions-menu';
import { ButtonLink } from '@/components/button-link';
import { AnnexeBadge, PaymentBadge, PendingBadge } from '@/components/contract-badges';
import { ContractFilterForm } from '@/components/contract-filter-form';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem, DropdownMenuLinkItem } from '@/components/ui/dropdown-menu';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { yearOf } from '@/lib/calendar';
import { filterContracts, isFiltering, readFilter } from '@/lib/contract-filter';
import {
  contractsPath,
  contractsQuery,
  isPast,
  statusLabels,
  summarizeWork,
} from '@/lib/contracts';
import { formatPeriod, today } from '@/lib/date';
import { downloadText } from '@/lib/download';
import { employersQuery } from '@/lib/employers';
import { exportEntries, exportFileName } from '@/lib/export';
import { importPath } from '@/lib/import';
import { useWideScreen } from '@/lib/media';
import { formatCents } from '@/lib/number';
import {
  describeGross,
  filterEntries,
  isPaymentShown,
  listEntries,
  paymentOfContract,
  plural,
  sumUp,
} from '@/lib/payments';

export function ContractsPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const isWide = useWideScreen();
  const error = contracts.error ?? employers.error;
  const hasData = contracts.data !== undefined && employers.data !== undefined;
  return (
    <Page title="Contrats" actions={<ListButtons />}>
      <div className="grid gap-6">
        {error && <FormError>{describeError(error)}</FormError>}
        {!error && !hasData && <Loading />}
        {contracts.data?.length === 0 && (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">Aucun contrat pour le moment.</p>
            {!isWide && <ListMenu />}
          </div>
        )}
        {hasData && contracts.data.length > 0 && (
          <FilteredContracts contracts={contracts.data} employers={employers.data} />
        )}
      </div>
      <Outlet />
    </Page>
  );
}

/** Dates of the contracts that the list shows, within its period, and the way to save them. */
function useExport() {
  const { data: contracts = [] } = useQuery(contractsQuery);
  const { data: employers = [] } = useQuery(employersQuery);
  const [params] = useSearchParams();
  const now = today();
  const filter = readFilter(params, employers);
  const { from, to } = filter;
  const shown = filterContracts(contracts, filter, now, employers);
  const entries = filterEntries(listEntries(shown, now), { from, to });
  return {
    count: entries.length,
    hasPeriod: from !== undefined || to !== undefined,
    save: () => {
      downloadText(
        exportFileName({ from, to }),
        'text/csv;charset=utf-8',
        exportEntries(entries, employers),
      );
    },
  };
}

const listButtonClass = 'h-11 border-input bg-card px-4 text-[0.9375rem]';

/** Occasional actions on the list, that a large screen has room for. */
function ListButtons() {
  const { count, save } = useExport();
  return (
    <div className="flex flex-wrap justify-end gap-2.5">
      <ButtonLink
        variant="outline"
        to={importPath}
        aria-label="Importer des contrats"
        className={listButtonClass}
      >
        <UploadIcon />
        <span>
          Importer<span className="max-lg:hidden"> des contrats</span>
        </span>
      </ButtonLink>
      <Button
        variant="outline"
        aria-label="Exporter les dates"
        className={listButtonClass}
        disabled={count === 0}
        onClick={save}
      >
        <DownloadIcon />
        <span>
          Exporter<span className="max-lg:hidden"> les dates</span>
        </span>
      </Button>
    </div>
  );
}

/** Same on a phone. */
function ListMenu() {
  const { count, save } = useExport();
  return (
    <ActionsMenu label="Actions sur la liste">
      <DropdownMenuLinkItem render={<Link to={importPath} />}>
        <UploadIcon />
        Importer des contrats
      </DropdownMenuLinkItem>
      <DropdownMenuItem disabled={count === 0} onClick={save}>
        <DownloadIcon />
        Exporter les dates
      </DropdownMenuItem>
    </ActionsMenu>
  );
}

/** Tells what the file contains, which the filters decide. */
function ExportNote() {
  const { count, hasPeriod } = useExport();
  return (
    <p className="text-sm text-muted-foreground">
      {count === 0 ? (
        `Aucune date à exporter${hasPeriod ? ' dans cette période' : ''}.`
      ) : (
        <>
          « Exporter les dates » enregistre un fichier CSV, pour LibreOffice ou Excel, avec{' '}
          {plural(count, 'date', 'dates')} : celles des contrats affichés
          {hasPeriod && ', dans la période choisie'}. Un cachet y compte pour 12 h. Les heures sont
          celles saisies, avant les plafonds appliqués par France Travail.
        </>
      )}
    </p>
  );
}

interface FilteredContractsProps {
  contracts: Contract[];
  employers: Employer[];
}

/** List of the contracts that match the filter, which the address of the page keeps. */
function FilteredContracts({ contracts, employers }: FilteredContractsProps) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const isWide = useWideScreen();
  // The form keeps its fields while it changes the address, and starts again from the address
  // when anything else does, such as the link of the menu.
  const state = location.state as { filterForm?: string } | null;
  const filterForm = state?.filterForm ?? location.key;

  const now = today();
  const filter = readFilter(params, employers);
  // The list is already sorted by start, the latest first.
  const found = filterContracts(contracts, filter, now, employers);
  const props = {
    names: new Map(employers.map(({ id, name }) => [id, name])),
    search: location.search,
    today: now,
  };
  return (
    <>
      <div className="grid gap-3">
        <ContractFilterForm
          key={filterForm}
          employers={employers}
          filter={filter}
          params={params}
          onChange={(changed) => {
            setParams(changed, { replace: true, state: { filterForm } });
          }}
        >
          {!isWide && <ListMenu />}
        </ContractFilterForm>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p role="status" className="text-sm text-muted-foreground empty:hidden">
            {isFiltering(filter) && describeCount(found.length, contracts.length)}
          </p>
          {isFiltering(filter) && (
            <ButtonLink variant="ghost" size="lg" to={contractsPath} replace>
              <XIcon />
              Effacer les filtres
            </ButtonLink>
          )}
        </div>
      </div>
      {found.length > 0 && (
        <div role="group" aria-label="Vos contrats" className="grid gap-9">
          <ContractSection
            title="En cours ou à venir"
            statusTitle="Signature"
            contracts={found.filter((contract) => !isPast(contract, now))}
            {...props}
          />
          <ContractSection
            title="Passés"
            statusTitle="Paiement"
            contracts={found.filter((contract) => isPast(contract, now))}
            {...props}
          />
          <ExportNote />
        </div>
      )}
    </>
  );
}

const describeCount = (found: number, total: number) =>
  found === 0
    ? 'Aucun contrat ne correspond à ces filtres.'
    : `${String(found)} sur ${String(total)} ${total > 1 ? 'contrats' : 'contrat'}`;

interface ListProps {
  /** Names of the employers. */
  names: Map<string, string>;
  /** Filter of the list, to find it again after a change. */
  search: string;
  today: string;
}

interface ContractSectionProps extends ListProps {
  title: string;
  /** Name of the last column. */
  statusTitle: string;
  contracts: Contract[];
}

/** Columns of a large screen. A smaller one stacks them on two sides. */
const columnsClass =
  'xl:grid-cols-[8.5rem_minmax(0,1fr)_7rem_5.5rem_6rem_10rem_2.5rem] xl:items-center xl:gap-x-4';

function ContractSection({ title, statusTitle, contracts, ...props }: ContractSectionProps) {
  const id = useId();
  if (contracts.length === 0) return null;
  const years = [...Map.groupBy(contracts, ({ startDate }) => yearOf(startDate))];
  const entries = listEntries(contracts, props.today);
  return (
    <section aria-labelledby={id}>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        <h2 id={id} className="text-xl leading-tight font-bold">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground md:text-[0.9375rem]">
          {[
            plural(contracts.length, 'contrat', 'contrats'),
            summarizeWork(entries.map(({ entry }) => entry)),
            describeGross(sumUp(entries)),
          ].join(' · ')}
        </p>
      </div>
      {/* Each contract is read as a whole: the names of the columns only help the eyes. */}
      <div
        aria-hidden="true"
        className={cn(
          'border-b border-border-strong px-2.5 pb-2 text-[0.8125rem] font-medium text-muted-foreground max-xl:hidden xl:grid',
          columnsClass,
        )}
      >
        <span>Dates</span>
        <span>Employeur</span>
        <span>Annexe</span>
        <span className="text-right">Travail</span>
        <span className="text-right">Brut</span>
        <span className="pl-3">{statusTitle}</span>
      </div>
      {years.map(([year, own]) => (
        <div key={year}>
          {years.length > 1 && (
            <h3
              id={`${id}-${year}`}
              className="border-b px-2.5 pt-5 pb-2 font-heading text-base font-bold text-soft-foreground max-xl:px-0"
            >
              {year}
            </h3>
          )}
          <ul aria-labelledby={years.length > 1 ? `${id}-${year}` : id}>
            {own.map((contract) => (
              <ContractItem key={contract.id} contract={contract} {...props} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function ContractItem({ contract, names, search, today }: ListProps & { contract: Contract }) {
  const { id, employerId, label, annexe, status, startDate, endDate, entries } = contract;
  const employerName = names.get(employerId) ?? 'Employeur inconnu';
  const period = formatPeriod(startDate, endDate);
  const payment = paymentOfContract(contract, today);
  const total = sumUp(listEntries([contract], today));
  return (
    <li
      className={cn(
        'relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-b py-3 text-[0.9375rem] hover:bg-muted has-[a:focus-visible]:rounded-md has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring xl:min-h-16 xl:px-2.5 xl:py-2',
        columnsClass,
      )}
    >
      <p className="text-sm text-muted-foreground xl:text-[0.9375rem] xl:font-medium xl:text-foreground">
        {period}
      </p>
      <div className="min-w-0 break-words max-xl:col-start-1">
        <p className="font-semibold">{employerName}</p>
        {label !== '' && <p className="text-sm text-muted-foreground">{label}</p>}
      </div>
      <p className="max-xl:col-start-1 max-xl:mt-1">
        <AnnexeBadge annexe={annexe} isShort />
      </p>
      <p className="text-right max-xl:col-start-2 max-xl:row-start-1 max-xl:font-semibold">
        {summarizeWork(entries)}
      </p>
      <p className="text-right tabular-nums max-xl:col-start-2 max-xl:row-start-2 max-xl:self-start max-xl:text-sm max-xl:text-muted-foreground">
        {total.unknownCount > 0 ? (
          'brut à compléter'
        ) : (
          <>
            {formatCents(total.grossCents)}
            <span className="xl:hidden"> brut</span>
          </>
        )}
      </p>
      <p className="flex flex-wrap gap-1 max-xl:col-start-2 max-xl:row-start-3 max-xl:mt-1 max-xl:justify-end xl:pl-3">
        {status === 'pending' && <PendingBadge />}
        {status === 'signed' && !isPast(contract, today) && (
          <span className="text-sm">{statusLabels.signed}</span>
        )}
        {payment !== 'upcoming' && isPaymentShown(contract, payment) && (
          <PaymentBadge state={payment} />
        )}
      </p>
      {/* Covers the whole contract, to be easy to reach. */}
      <Link
        to={{ pathname: `${contractsPath}/${id}`, search }}
        preventScrollReset
        aria-label={`Modifier ${employerName}, ${period}`}
        className="outline-none after:absolute after:inset-0 max-xl:absolute max-xl:inset-0 xl:justify-self-center xl:text-soft-foreground"
      >
        <PencilIcon aria-hidden="true" className="size-4.5 max-xl:hidden" />
      </Link>
    </li>
  );
}
