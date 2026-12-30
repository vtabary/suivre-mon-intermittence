import type { Entitlement } from '@smi/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { DeletionButton } from '@/components/deletion-button';
import type { Close } from '@/components/form-drawer';
import { deleteEntitlement, entitlementsQuery, nameEntitlement } from '@/lib/entitlements';

interface EntitlementDeletionProps {
  entitlement: Entitlement;
  /** Closes the drawer that shows the rights, before they disappear. */
  onClose: Close;
}

export function EntitlementDeletion({ entitlement, onClose }: EntitlementDeletionProps) {
  const client = useQueryClient();
  return (
    <DeletionButton
      label="Supprimer le droit"
      description={`${nameEntitlement(entitlement)} : ce droit sera supprimé définitivement.`}
      onDelete={() => deleteEntitlement(entitlement.id)}
      onDeleted={async () => {
        await onClose();
        await client.invalidateQueries({ queryKey: entitlementsQuery.queryKey });
      }}
    />
  );
}
