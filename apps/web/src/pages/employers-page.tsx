import type { Employer } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DeletionConfirmation } from '@/components/deletion-confirmation';
import { EmployerForm } from '@/components/employer-form';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { deleteEmployer, employersQuery, formatSiret } from '@/lib/employers';

export function EmployersPage() {
  const { data: employers, error } = useQuery(employersQuery);
  return (
    <Page title="Employeurs">
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Ajouter un employeur</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EmployerForm />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Vos employeurs</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {error && <FormError>{describeError(error)}</FormError>}
            {employers?.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucun employeur pour le moment.</p>
            )}
            {employers && employers.length > 0 && (
              <ul aria-label="Vos employeurs" className="divide-y">
                {employers.map((employer) => (
                  <EmployerItem key={employer.id} employer={employer} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}

function EmployerItem({ employer }: { employer: Employer }) {
  const [action, setAction] = useState<'change' | 'delete'>();
  const { id, name, siret } = employer;
  const close = () => {
    setAction(undefined);
  };
  if (action === 'change') {
    return (
      <li className="py-4">
        <EmployerForm employer={employer} onSaved={close} onCancel={close} />
      </li>
    );
  }
  if (action === 'delete') {
    return (
      <li className="py-4">
        <EmployerDeletion id={id} name={name} onCancel={close} />
      </li>
    );
  }
  return (
    <li className="flex min-h-16 flex-wrap items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="font-medium break-words">{name}</p>
        {siret && <p className="text-sm text-muted-foreground">SIRET {formatSiret(siret)}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="lg"
          aria-label={`Modifier ${name}`}
          onClick={() => {
            setAction('change');
          }}
        >
          Modifier
        </Button>
        <Button
          variant="outline"
          size="lg"
          aria-label={`Supprimer ${name}`}
          onClick={() => {
            setAction('delete');
          }}
        >
          Supprimer
        </Button>
      </div>
    </li>
  );
}

interface EmployerDeletionProps {
  id: string;
  name: string;
  onCancel: () => void;
}

function EmployerDeletion({ id, name, onCancel }: EmployerDeletionProps) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => deleteEmployer(id),
    onSuccess: () => client.invalidateQueries({ queryKey: employersQuery.queryKey }),
  });
  return (
    <DeletionConfirmation
      error={error}
      isPending={isPending}
      onConfirm={mutate}
      onCancel={onCancel}
    >
      {name} sera supprimé définitivement.
    </DeletionConfirmation>
  );
}
