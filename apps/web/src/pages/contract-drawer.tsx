import type { Contract } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useParams, useSearchParams } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { ContractForm } from '@/components/contract-form';
import { DeletionButton } from '@/components/deletion-button';
import { FormError } from '@/components/form';
import { ItemDrawer, type Close } from '@/components/form-drawer';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { readNewDate, withoutNewDate } from '@/lib/calendar';
import { contractsQuery, deleteContract, lastAnnexe } from '@/lib/contracts';
import { employersQuery, newEmployerPath } from '@/lib/employers';

/** Creates a contract, or changes the one that the address names, over the list or the calendar. */
export function ContractDrawer({ parent }: { parent: string }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { data: contracts, error } = useQuery(contractsQuery);
  return (
    <ItemDrawer
      id={id}
      items={contracts}
      error={error}
      addTitle="Ajouter un contrat"
      editTitle="Modifier le contrat"
      // The page below keeps its month or its filter.
      parent={parent + withoutNewDate(params)}
    >
      {(contract, close) => (
        <>
          <ContractFields contract={contract} contracts={contracts ?? []} onClose={close} />
          {contract && <ContractDeletion contract={contract} onClose={close} />}
        </>
      )}
    </ItemDrawer>
  );
}

interface ContractFieldsProps {
  contract: Contract | undefined;
  contracts: Contract[];
  onClose: Close;
}

function ContractFields({ contract, contracts, onClose }: ContractFieldsProps) {
  const [params] = useSearchParams();
  const { data: employers, error } = useQuery(employersQuery);
  if (!employers) return error ? <FormError>{describeError(error)}</FormError> : <Loading />;
  if (employers.length === 0) {
    return (
      <div className="grid justify-items-start gap-4">
        <p>Pour saisir un contrat, ajoutez d’abord son employeur.</p>
        <ButtonLink size="lg" to={newEmployerPath}>
          <PlusIcon />
          Ajouter un employeur
        </ButtonLink>
      </div>
    );
  }
  return (
    <ContractForm
      employers={employers}
      {...(contract && { contract })}
      defaultAnnexe={lastAnnexe(contracts)}
      defaultDate={readNewDate(params)}
      onClose={onClose}
    />
  );
}

function ContractDeletion({ contract, onClose }: { contract: Contract; onClose: Close }) {
  const client = useQueryClient();
  return (
    <DeletionButton
      label="Supprimer le contrat"
      description="Le contrat et toutes ses dates seront supprimés définitivement."
      onDelete={() => deleteContract(contract.id)}
      onDeleted={async () => {
        // Closes first: the contract no longer exists once the list is up to date.
        await onClose();
        await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
      }}
    />
  );
}
