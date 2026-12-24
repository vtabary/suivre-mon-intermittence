import type { Contract } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { FormError } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import {
  annexeLabels,
  contractsPath,
  contractsQuery,
  newContractPath,
  statusLabels,
  summarize,
} from '@/lib/contracts';
import { formatPeriod } from '@/lib/date';
import { employersQuery } from '@/lib/employers';

export function ContractsPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const error = contracts.error ?? employers.error;
  const names = new Map(employers.data?.map(({ id, name }) => [id, name]));
  return (
    <Page title="Contrats">
      <div className="grid gap-6">
        <Button asChild size="lg" className="justify-self-start">
          <Link to={newContractPath}>Ajouter un contrat</Link>
        </Button>
        <Card>
          <CardContent className="grid gap-4">
            {error && <FormError>{describeError(error)}</FormError>}
            {contracts.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucun contrat pour le moment.</p>
            )}
            {contracts.data && contracts.data.length > 0 && employers.data && (
              <ul aria-label="Vos contrats" className="divide-y">
                {contracts.data.map((contract) => (
                  <ContractItem
                    key={contract.id}
                    contract={contract}
                    employerName={names.get(contract.employerId) ?? 'Employeur inconnu'}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}

function ContractItem({ contract, employerName }: { contract: Contract; employerName: string }) {
  const { id, annexe, status, startDate, endDate, entries } = contract;
  const period = formatPeriod(startDate, endDate);
  return (
    <li className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <div className="grid min-w-0 gap-1">
        <p className="font-medium break-words">{employerName}</p>
        <p className="text-sm">{period}</p>
        <p className="text-sm text-muted-foreground">{summarize(entries)}</p>
        <p className="flex flex-wrap gap-2">
          <Badge variant="secondary">{annexeLabels[annexe]}</Badge>
          <Badge variant="outline">{statusLabels[status]}</Badge>
        </p>
      </div>
      <Button asChild variant="outline" size="lg">
        <Link to={`${contractsPath}/${id}`} aria-label={`Modifier ${employerName}, ${period}`}>
          Modifier
        </Link>
      </Button>
    </li>
  );
}
