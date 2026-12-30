import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { EntitlementDeletion } from '@/components/entitlement-deletion';
import { EntitlementForm } from '@/components/entitlement-form';
import { ItemDrawer } from '@/components/form-drawer';
import { entitlementsPath, entitlementsQuery } from '@/lib/entitlements';

/** Adds rights, or changes those that the address names, over the list. */
export function EntitlementDrawer() {
  const { id } = useParams();
  const { data, error } = useQuery(entitlementsQuery);
  return (
    <ItemDrawer
      id={id}
      items={data}
      error={error}
      addTitle="Ajouter un droit"
      editTitle="Modifier le droit"
      parent={entitlementsPath}
    >
      {(entitlement, close) => (
        <>
          <EntitlementForm {...(entitlement && { entitlement })} onClose={close} />
          {entitlement && <EntitlementDeletion entitlement={entitlement} onClose={close} />}
        </>
      )}
    </ItemDrawer>
  );
}
