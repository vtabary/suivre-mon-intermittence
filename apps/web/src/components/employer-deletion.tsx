import type { Employer } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DeletionButton } from '@/components/deletion-button';
import type { Close } from '@/components/form-drawer';
import { Hint } from '@/components/hint';
import { contractsQuery } from '@/lib/contracts';
import { deleteEmployer, employersQuery } from '@/lib/employers';
import { plural } from '@/lib/payments';

interface EmployerDeletionProps {
  employer: Employer;
  /** Closes the drawer that shows the employer, before it disappears. */
  onClose: Close;
}

export function EmployerDeletion({ employer: { id, name }, onClose }: EmployerDeletionProps) {
  const client = useQueryClient();
  // Until they are known, the server refuses the deletion anyway.
  const { data: contracts } = useQuery(contractsQuery);
  const count = contracts?.filter(({ employerId }) => employerId === id).length ?? 0;
  return (
    <div className="grid gap-2">
      <DeletionButton
        label="Supprimer l’employeur"
        description={`${name} : cet employeur sera supprimé définitivement.`}
        disabled={count > 0}
        onDelete={() => deleteEmployer(id)}
        onDeleted={async () => {
          await onClose();
          await client.invalidateQueries({ queryKey: employersQuery.queryKey });
        }}
      />
      {count > 0 && (
        <Hint>
          Impossible tant que {plural(count, 'contrat l’utilise', 'contrats l’utilisent')} :
          supprimez-les d’abord, ou changez leur employeur.
        </Hint>
      )}
    </div>
  );
}
