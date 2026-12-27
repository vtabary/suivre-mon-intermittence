import type { Contract, Employer } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router';
import { AnnexeBadge, PaymentBadge } from '@/components/contract-badges';
import { ContractFilterForm } from '@/components/contract-filter-form';
import { FormError } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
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
import { paymentOfContract, paymentsPath } from '@/lib/payments';

export function ContractsPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const { search } = useLocation();
  const error = contracts.error ?? employers.error;
  return (
    <Page title="Contrats">
      <div className="grid gap-6">
        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg">
            <Link to={{ pathname: newContractPath, search }} preventScrollReset>
              Ajouter un contrat
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to={paymentsPath}>Suivre les paiements</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to={creditedPeriodsPath}>Absences et formations</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to={entitlementsPath}>Droits</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to={exportPath}>Exporter les dates</Link>
          </Button>
        </div>
        <Card>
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
          <Button asChild variant="outline" size="lg">
            <Link to={contractsPath} replace>
              Effacer les filtres
            </Link>
          </Button>
        )}
      </div>
      {found.length > 0 && (
        <ul aria-label="Vos contrats" className="divide-y">
          {found.map((contract) => (
            <ContractItem
              key={contract.id}
              contract={contract}
              employerName={names.get(contract.employerId) ?? 'Employeur inconnu'}
              search={location.search}
            />
          ))}
        </ul>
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
  return (
    <li className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <div className="grid min-w-0 gap-1">
        <p className="font-medium break-words">{employerName}</p>
        {label !== '' && <p className="text-sm break-words">{label}</p>}
        <p className="text-sm">{period}</p>
        <p className="text-sm text-muted-foreground">{summarize(entries)}</p>
        <p className="flex flex-wrap gap-2">
          <AnnexeBadge annexe={annexe} />
          <Badge variant="outline">{statusLabels[shownStatus(contract, today())]}</Badge>
          <PaymentBadge state={paymentOfContract(contract, today())} />
        </p>
      </div>
      <Button asChild variant="outline" size="lg">
        <Link
          to={{ pathname: `${contractsPath}/${id}`, search }}
          preventScrollReset
          aria-label={`Modifier ${employerName}, ${period}`}
        >
          Modifier
        </Link>
      </Button>
    </li>
  );
}
