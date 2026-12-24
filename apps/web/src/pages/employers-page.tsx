import type { Employer } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EmployerForm } from '@/components/employer-form';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { employersQuery, formatSiret } from '@/lib/employers';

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
  const [editing, setEditing] = useState(false);
  const { name, siret } = employer;
  if (editing) {
    const close = () => {
      setEditing(false);
    };
    return (
      <li className="py-4">
        <EmployerForm employer={employer} onSaved={close} onCancel={close} />
      </li>
    );
  }
  return (
    <li className="flex min-h-16 items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="font-medium break-words">{name}</p>
        {siret && <p className="text-sm text-muted-foreground">SIRET {formatSiret(siret)}</p>}
      </div>
      <Button
        variant="outline"
        size="lg"
        aria-label={`Modifier ${name}`}
        onClick={() => {
          setEditing(true);
        }}
      >
        Modifier
      </Button>
    </li>
  );
}
