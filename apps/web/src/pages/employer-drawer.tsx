import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { EmployerForm } from '@/components/employer-form';
import { ItemDrawer } from '@/components/form-drawer';
import { employersPath, employersQuery } from '@/lib/employers';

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
      {(employer, close) => <EmployerForm {...(employer && { employer })} onClose={close} />}
    </ItemDrawer>
  );
}
