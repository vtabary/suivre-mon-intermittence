import type { Contract, Employer } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { PlusIcon, SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Outlet } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { employerColumnsClass, EmployerItem } from '@/components/employer-item';
import { FormError } from '@/components/form';
import { Input } from '@/components/ui/input';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { contractsQuery } from '@/lib/contracts';
import { today } from '@/lib/date';
import { employersQuery, newEmployerPath, searchEmployers } from '@/lib/employers';
import { useWideScreen } from '@/lib/media';

export function EmployersPage() {
  const { data: employers, error: employersError } = useQuery(employersQuery);
  const { data: contracts, error: contractsError } = useQuery(contractsQuery);
  const isWide = useWideScreen();
  const error = employersError ?? contractsError;
  const add = (
    <ButtonLink className="h-11 px-4 text-[0.9375rem]" to={newEmployerPath} preventScrollReset>
      <PlusIcon />
      Ajouter un employeur
    </ButtonLink>
  );
  return (
    <Page title="Employeurs" actions={add}>
      <div className="grid grid-cols-1 gap-6">
        {!isWide && add}
        {error && <FormError>{describeError(error)}</FormError>}
        {!error && !employers && <Loading />}
        {employers?.length === 0 && (
          <p className="text-sm text-muted-foreground">Aucun employeur pour le moment.</p>
        )}
        {employers && employers.length > 0 && (
          <EmployerList employers={employers} contracts={contracts} />
        )}
      </div>
      <Outlet />
    </Page>
  );
}

interface EmployerListProps {
  employers: Employer[];
  /** Missing until they are known. */
  contracts: Contract[] | undefined;
}

function EmployerList({ employers, contracts }: EmployerListProps) {
  const [text, setText] = useState('');
  const found = searchEmployers(employers, text);
  const byEmployer = contracts && Map.groupBy(contracts, ({ employerId }) => employerId);
  const now = today();
  return (
    <>
      <div className="relative md:max-w-105">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-3.25 left-3.5 size-4.5 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Rechercher un employeur"
          placeholder="Rechercher un employeur"
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
          className="h-11 bg-card pl-10.5"
        />
      </div>
      <p role="status" className={found.length > 0 ? 'sr-only' : 'text-muted-foreground'}>
        {found.length === 0
          ? 'Aucun employeur ne correspond à cette recherche.'
          : text.trim() !== '' && `${String(found.length)} sur ${String(employers.length)}`}
      </p>
      {found.length > 0 && (
        <div>
          {/* Each employer is read as a whole: the names of the columns only help the eyes. */}
          <div
            aria-hidden="true"
            className={cn(
              'border-b border-border-strong px-2.5 pb-2 text-right text-[0.8125rem] font-medium text-muted-foreground max-xl:hidden',
              employerColumnsClass,
            )}
          >
            <span className="text-left">Employeur</span>
            <span>Contrats</span>
            <span>Heures</span>
            <span>Brut total</span>
            <span>Reste à payer</span>
          </div>
          <ul aria-label="Vos employeurs">
            {found.map((employer) => (
              <EmployerItem
                key={employer.id}
                employer={employer}
                contracts={byEmployer && (byEmployer.get(employer.id) ?? [])}
                today={now}
              />
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-2 text-sm text-muted-foreground">
        <p>
          Les heures et le brut réunissent tous les contrats, y compris à venir. Un cachet compte
          pour 12 h, et les plafonds mensuels ne sont pas appliqués. Le reste à payer est le brut
          des contrats passés qui ne sont pas payés.
        </p>
        <p>Un employeur ne peut être supprimé que si aucun contrat ne l’utilise.</p>
      </div>
    </>
  );
}
