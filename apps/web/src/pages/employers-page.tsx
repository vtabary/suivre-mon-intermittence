import type { Employer } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { Link, Outlet } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { DeletionButton } from '@/components/deletion-button';
import { FormError } from '@/components/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { filterParams } from '@/lib/contract-filter';
import { contractsPath, contractsQuery } from '@/lib/contracts';
import {
  deleteEmployer,
  employersPath,
  employersQuery,
  formatSiret,
  newEmployerPath,
} from '@/lib/employers';
import { plural } from '@/lib/payments';

export function EmployersPage() {
  const { data: employers, error: employersError } = useQuery(employersQuery);
  const { data: contracts, error: contractsError } = useQuery(contractsQuery);
  const error = employersError ?? contractsError;
  return (
    <Page title="Employeurs">
      <div className="grid gap-6">
        <ButtonLink
          size="lg"
          className="justify-self-start"
          to={newEmployerPath}
          preventScrollReset
        >
          <PlusIcon />
          Ajouter un employeur
        </ButtonLink>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Vos employeurs</h2>
            </CardTitle>
            <CardDescription>
              Un employeur ne peut être supprimé que si aucun contrat ne l’utilise.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {error && <FormError>{describeError(error)}</FormError>}
            {employers?.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucun employeur pour le moment.</p>
            )}
            {employers && employers.length > 0 && (
              <ul aria-label="Vos employeurs" className="divide-y">
                {employers.map((employer) => (
                  <EmployerItem
                    key={employer.id}
                    employer={employer}
                    contractCount={
                      contracts?.filter(({ employerId }) => employerId === employer.id).length
                    }
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      <Outlet />
    </Page>
  );
}

interface EmployerItemProps {
  employer: Employer;
  /** Missing until the contracts are known. The server refuses the deletion anyway. */
  contractCount: number | undefined;
}

function EmployerItem({ employer, contractCount }: EmployerItemProps) {
  const client = useQueryClient();
  const { id, name, siret } = employer;
  const count = plural(contractCount ?? 0, 'contrat', 'contrats');
  return (
    <li className="flex min-h-16 flex-wrap items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="font-medium break-words">{name}</p>
        {contractCount !== undefined && (
          <p className="text-sm text-muted-foreground">
            {contractCount === 0 ? (
              'Aucun contrat'
            ) : (
              <Link
                to={{
                  pathname: contractsPath,
                  search: new URLSearchParams({ [filterParams.employerId]: id }).toString(),
                }}
                aria-label={`${count} avec ${name}`}
                className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                {count}
              </Link>
            )}
          </p>
        )}
        {siret && <p className="text-sm text-muted-foreground">SIRET {formatSiret(siret)}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink
          variant="outline"
          size="lg"
          to={`${employersPath}/${id}`}
          preventScrollReset
          aria-label={`Modifier ${name}`}
        >
          <PencilIcon />
          Modifier
        </ButtonLink>
        <DeletionButton
          label={`Supprimer ${name}`}
          shortLabel="Supprimer"
          description="Cet employeur sera supprimé définitivement."
          disabled={contractCount !== undefined && contractCount > 0}
          onDelete={() => deleteEmployer(id)}
          onDeleted={() => client.invalidateQueries({ queryKey: employersQuery.queryKey })}
        />
      </div>
    </li>
  );
}
