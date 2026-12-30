import type { Contract, Employer } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { XIcon } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { ContractFilterForm } from '@/components/contract-filter-form';
import { ContractSection } from '@/components/contract-section';
import { ExportNote, ListButtons, ListMenu } from '@/components/contracts-export';
import { FormError } from '@/components/form';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { filterContracts, isFiltering, readFilter } from '@/lib/contract-filter';
import { contractsPath, contractsQuery, isPast } from '@/lib/contracts';
import { today } from '@/lib/date';
import { employersQuery } from '@/lib/employers';
import { useWideScreen } from '@/lib/media';
import { scrollKeyOf } from '@/lib/scroll';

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
    scrollKey: scrollKeyOf(location),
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
