import type { Contract } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ContractForm } from '@/components/contract-form';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { contractsPath, contractsQuery, deleteContract, lastAnnexe } from '@/lib/contracts';
import { employersQuery } from '@/lib/employers';
import { NotFoundPage } from '@/pages/not-found-page';

/** Address of the list, with the filter that it had when this page was opened. */
const useListAddress = () => ({ pathname: contractsPath, search: useLocation().search });

/** Creates a contract, or changes the one that the address names. */
export function ContractPage() {
  const { id } = useParams();
  const listAddress = useListAddress();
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
          <Link to={listAddress}>Retour aux contrats</Link>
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
                  onSaved={() => void navigate(listAddress)}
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
  const listAddress = useListAddress();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => deleteContract(contract.id),
    onSuccess: async () => {
      // Leaves first: this page no longer exists once the list is up to date.
      await navigate(listAddress);
      await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
    },
  });
  if (!confirming) {
    return (
      <Button
        variant="outline"
        size="lg"
        className="justify-self-start"
        onClick={() => {
          setConfirming(true);
        }}
      >
        Supprimer le contrat
      </Button>
    );
  }
  return (
    <div className="grid gap-4">
      <p role="status">Le contrat et toutes ses dates seront supprimés définitivement.</p>
      {error && <FormError>{describeError(error)}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="destructive"
          size="lg"
          disabled={isPending}
          onClick={() => {
            mutate();
          }}
        >
          Supprimer définitivement
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={() => {
            setConfirming(false);
          }}
        >
          Annuler
        </Button>
      </div>
    </div>
  );
}
