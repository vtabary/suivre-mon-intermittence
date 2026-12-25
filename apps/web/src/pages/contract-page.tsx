import type { Contract } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ContractForm } from '@/components/contract-form';
import { DeletionButton } from '@/components/deletion-button';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { monthAddress, readContractParams } from '@/lib/calendar';
import { contractsPath, contractsQuery, deleteContract, lastAnnexe } from '@/lib/contracts';
import { employersQuery } from '@/lib/employers';
import { NotFoundPage } from '@/pages/not-found-page';

/** Page that opened this one: a month of the calendar, or the list with the filter that it had. */
function useOrigin() {
  const [params] = useSearchParams();
  const { month } = readContractParams(params);
  return month === undefined
    ? { address: { pathname: contractsPath, search: params.toString() }, name: 'aux contrats' }
    : { address: monthAddress(month), name: 'au calendrier' };
}

/** Creates a contract, or changes the one that the address names. */
export function ContractPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const origin = useOrigin();
  const navigate = useNavigate();
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const error = contracts.error ?? employers.error;
  const contract = contracts.data?.find((one) => one.id === id);
  if (id !== undefined && contracts.data && !contract) return <NotFoundPage />;

  return (
    <Page title={id === undefined ? 'Ajouter un contrat' : 'Modifier le contrat'}>
      <div className="grid gap-6">
        <Button asChild variant="outline" size="lg" className="justify-self-start">
          <Link to={origin.address}>Retour {origin.name}</Link>
        </Button>
        {contracts.data && employers.data ? (
          <Card>
            <CardContent>
              {employers.data.length === 0 ? (
                <div className="grid justify-items-start gap-4">
                  <p>Pour saisir un contrat, ajoutez d’abord son employeur.</p>
                  <Button asChild size="lg">
                    <Link to="/employeurs">Ajouter un employeur</Link>
                  </Button>
                </div>
              ) : (
                <ContractForm
                  key={id}
                  employers={employers.data}
                  {...(contract && { contract })}
                  defaultAnnexe={lastAnnexe(contracts.data)}
                  defaultDate={readContractParams(params).date}
                  onSaved={() => void navigate(origin.address)}
                />
              )}
            </CardContent>
          </Card>
        ) : error ? (
          <FormError>{describeError(error)}</FormError>
        ) : (
          <Loading />
        )}
        {contract && <ContractDeletion contract={contract} />}
      </div>
    </Page>
  );
}

function ContractDeletion({ contract }: { contract: Contract }) {
  const client = useQueryClient();
  const { address } = useOrigin();
  const navigate = useNavigate();
  return (
    <DeletionButton
      label="Supprimer le contrat"
      description="Le contrat et toutes ses dates seront supprimés définitivement."
      onDelete={() => deleteContract(contract.id)}
      onDeleted={async () => {
        // Leaves first: this page no longer exists once the list is up to date.
        await navigate(address);
        await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
      }}
    />
  );
}
