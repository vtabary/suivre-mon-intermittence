import { ActionsMenu } from '@/components/actions-menu';
import { ButtonLink } from '@/components/button-link';
import { AnnexeBadge, PaymentBadge } from '@/components/contract-badges';
import { ContractFilterForm } from '@/components/contract-filter-form';
import { FormError } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenuLinkItem } from '@/components/ui/dropdown-menu';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { yearOf } from '@/lib/calendar';
import { filterContracts, isFiltering, readFilter } from '@/lib/contract-filter';
import {
  contractsPath,
  contractsQuery,
  newContractPath,
  shownStatus,
  statusLabels,
  summarize,
} from '@/lib/contracts';
import { creditedPeriodsPath } from '@/lib/credited-periods';
import { formatPeriod, today } from '@/lib/date';
import { employersQuery } from '@/lib/employers';
import { entitlementsPath } from '@/lib/entitlements';
import { exportPath } from '@/lib/export';
import { importPath } from '@/lib/import';
import { isPaymentShown, paymentOfContract, paymentsPath } from '@/lib/payments';
import type { Contract, Employer } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheckIcon,
  CalendarOffIcon,
  DownloadIcon,
  EuroIcon,
  PencilIcon,
  PlusIcon,
  UploadIcon,
  XIcon,
} from 'lucide-react';
import { useId } from 'react';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router';

export function ContractsPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const { search } = useLocation();
  const error = contracts.error ?? employers.error;
  return (
    <Page title="Contrats">
      <div className="grid gap-6">
        <div className="flex flex-wrap gap-2">
          <ButtonLink size="lg" to={{ pathname: newContractPath, search }} preventScrollReset>
            <PlusIcon />
            Ajouter un contrat
          </ButtonLink>
          {/* From the `md` breakpoint, these pages are in the side column. */}
          <ButtonLink variant="outline" size="lg" className="md:hidden" to={paymentsPath}>
            <EuroIcon />
            Suivre les paiements
          </ButtonLink>
          <ButtonLink variant="outline" size="lg" className="md:hidden" to={creditedPeriodsPath}>
            <CalendarOffIcon />
            Absences et formations
          </ButtonLink>
          <ButtonLink variant="outline" size="lg" className="md:hidden" to={entitlementsPath}>
            <BadgeCheckIcon />
            Droits
          </ButtonLink>
        </div>
        <Card>
          <CardHeader className="items-center">
            <CardTitle>
              <h2>Vos contrats</h2>
            </CardTitle>
            <CardAction className="row-span-1">
              <ActionsMenu label="Actions sur la liste">
                <DropdownMenuLinkItem render={<Link to={importPath} />}>
                  <UploadIcon />
                  Importer des contrats
                </DropdownMenuLinkItem>
                <DropdownMenuLinkItem render={<Link to={exportPath} />}>
                  <DownloadIcon />
                  Exporter les dates
                </DropdownMenuLinkItem>
              </ActionsMenu>
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-4">
            {error && <FormError>{describeError(error)}</FormError>}
            {contracts.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucun contrat pour le moment.</p>
            )}
            {contracts.data && contracts.data.length > 0 && employers.data && (
              <FilteredContracts contracts={contracts.data} employers={employers.data} />
            )}
          </CardContent>
        </Card>
      </div>
      <Outlet />
    </Page>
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
  // The form keeps its fields while it changes the address, and starts again from the address
  // when anything else does, such as the link of the menu.
  const state = location.state as { filterForm?: string } | null;
  const filterForm = state?.filterForm ?? location.key;

  const filter = readFilter(params, employers);
  const found = filterContracts(contracts, filter, today());
  // The list is already sorted by start, the latest first.
  const years = [...Map.groupBy(found, ({ startDate }) => yearOf(startDate))];
  const listId = useId();
  const names = new Map(employers.map(({ id, name }) => [id, name]));
  return (
    <>
      <ContractFilterForm
        key={filterForm}
        employers={employers}
        filter={filter}
        onChange={(changed) => {
          setParams(changed, { replace: true, state: { filterForm } });
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p role="status" className="text-sm text-muted-foreground empty:hidden">
          {isFiltering(filter) && describeCount(found.length, contracts.length)}
        </p>
        {isFiltering(filter) && (
          <ButtonLink variant="outline" size="lg" to={contractsPath} replace>
            <XIcon />
            Effacer les filtres
          </ButtonLink>
        )}
      </div>
      {found.length > 0 && (
        <div role="group" aria-label="Vos contrats" className="grid gap-4">
          {years.map(([year, own]) => (
            <div key={year} className="grid gap-4">
              <h3
                id={`${listId}-${year}`}
                className="flex items-center gap-3 text-sm font-semibold text-muted-foreground before:h-px before:flex-1 before:bg-input after:h-px after:flex-1 after:bg-input"
              >
                {year}
              </h3>
              <ul aria-labelledby={`${listId}-${year}`} className="divide-y">
                {own.map((contract) => (
                  <ContractItem
                    key={contract.id}
                    contract={contract}
                    employerName={names.get(contract.employerId) ?? 'Employeur inconnu'}
                    search={location.search}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

const describeCount = (found: number, total: number) =>
  found === 0
    ? 'Aucun contrat ne correspond à ces filtres.'
    : `${String(found)} sur ${String(total)} ${total > 1 ? 'contrats' : 'contrat'}`;

interface ContractItemProps {
  contract: Contract;
  employerName: string;
  /** Filter of the list, to find it again after the change. */
  search: string;
}

function ContractItem({ contract, employerName, search }: ContractItemProps) {
  const { id, label, annexe, startDate, endDate, entries } = contract;
  const period = formatPeriod(startDate, endDate);
  const payment = paymentOfContract(contract, today());
  return (
    <li className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div className="grid min-w-0 gap-1 text-sm">
        <p className="break-words">
          {period}
          {' · '}
          <span className="font-semibold">{employerName}</span>
          {label !== '' && (
            <>
              {' · '}
              <span>{label}</span>
            </>
          )}
        </p>
        <p className="text-muted-foreground">{summarize(entries)}</p>
        <p className="flex flex-wrap gap-1.5">
          <AnnexeBadge annexe={annexe} />
          <Badge variant="outline">{statusLabels[shownStatus(contract, today())]}</Badge>
          {isPaymentShown(contract, payment) && <PaymentBadge state={payment} />}
        </p>
      </div>
      <ButtonLink
        variant="outline"
        size="lg"
        to={{ pathname: `${contractsPath}/${id}`, search }}
        preventScrollReset
        aria-label={`Modifier ${employerName}, ${period}`}
        className="max-sm:w-10 max-sm:px-0"
      >
        <PencilIcon />
        <span className="max-sm:hidden">Modifier</span>
      </ButtonLink>
    </li>
  );
}
