import type { Contract } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { ContractForm } from '@/components/contract-form';
import { DeletionButton } from '@/components/deletion-button';
import { FormError } from '@/components/form';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { readNewDate, withoutNewDate } from '@/lib/calendar';
import { contractsQuery, deleteContract, lastAnnexe } from '@/lib/contracts';
import { employersQuery } from '@/lib/employers';
import { scrollStateOf, type ScrollState } from '@/lib/scroll';

/** Creates a contract, or changes the one that the address names. */
export function ContractPage({ parent }: { parent: string }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  // Kept from the start: the address changes while an employer is added.
  const [scrollKey] = useState(() => scrollStateOf(location)?.openerKey);
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const error = contracts.error ?? employers.error;
  const contract = contracts.data?.find((one) => one.id === id);

  /** Goes back to the page that opened this one, which keeps its filter or its month. */
  const close = () =>
    navigate(parent + withoutNewDate(params), {
      replace: true,
      state: { scrollKey } satisfies ScrollState,
    });

  return (
    <Page title={id === undefined ? 'Ajouter un contrat' : 'Modifier le contrat'} onClose={close}>
      {!contracts.data || !employers.data ? (
        error ? (
          <FormError>{describeError(error)}</FormError>
        ) : (
          <Loading />
        )
      ) : id !== undefined && !contract ? (
        <p>Ce contrat n’existe pas, ou a été supprimé.</p>
      ) : (
        <ContractForm
          key={id}
          employers={employers.data}
          contracts={contracts.data}
          {...(contract && { contract })}
          defaultAnnexe={lastAnnexe(contracts.data)}
          defaultDate={readNewDate(params)}
          onClose={close}
        >
          {contract && <ContractDeletion contract={contract} onClose={close} />}
        </ContractForm>
      )}
    </Page>
  );
}

interface ContractDeletionProps {
  contract: Contract;
  onClose: () => unknown;
}

function ContractDeletion({ contract, onClose }: ContractDeletionProps) {
  const client = useQueryClient();
  return (
    <DeletionButton
      label="Supprimer le contrat"
      description="Le contrat et toutes ses dates seront supprimés définitivement."
      onDelete={() => deleteContract(contract.id)}
      onDeleted={async () => {
        // Leaves first: the contract no longer exists once the list is up to date.
        await onClose();
        await client.invalidateQueries({ queryKey: contractsQuery.queryKey });
      }}
    />
  );
}
