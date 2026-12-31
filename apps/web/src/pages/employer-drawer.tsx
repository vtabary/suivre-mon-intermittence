import { useQuery } from '@tanstack/react-query';
import { useLocation, useOutletContext, useParams } from 'react-router';
import { EmployerDeletion } from '@/components/employer-deletion';
import { EmployerForm } from '@/components/employer-form';
import { FormDrawer, ItemDrawer } from '@/components/form-drawer';
import { employersPath, employersQuery, type EmployerAdded } from '@/lib/employers';

/** Adds an employer, or changes the one that the address names, over the list. */
export function EmployerDrawer() {
  const { id } = useParams();
  const { data, error } = useQuery(employersQuery);
  return (
    <ItemDrawer
      id={id}
      items={data}
      error={error}
      addTitle="Ajouter un employeur"
      editTitle="Modifier l’employeur"
      parent={employersPath}
    >
      {(employer, close) => (
        <>
          <EmployerForm {...(employer && { employer })} onClose={close} />
          {employer && <EmployerDeletion employer={employer} onClose={close} />}
        </>
      )}
    </ItemDrawer>
  );
}

/** Adds an employer over the page of a contract, which then chooses it. */
export function ContractEmployerDrawer() {
  const { pathname, search } = useLocation();
  const onAdded = useOutletContext<EmployerAdded>();
  return (
    <FormDrawer
      title="Ajouter un employeur"
      parent={pathname.slice(0, pathname.lastIndexOf('/')) + search}
    >
      {(close) => (
        <EmployerForm
          onSaved={({ id }) => {
            onAdded(id);
          }}
          onClose={close}
        />
      )}
    </FormDrawer>
  );
}
