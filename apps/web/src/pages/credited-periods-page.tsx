import type { CreditedPeriod } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CreditedPeriodForm } from '@/components/credited-period-form';
import { DeletionButton } from '@/components/deletion-button';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import {
  creditedPeriodsQuery,
  deleteCreditedPeriod,
  periodKindLabels,
} from '@/lib/credited-periods';
import { formatPeriod } from '@/lib/date';
import { formatDecimal } from '@/lib/number';

export function CreditedPeriodsPage() {
  const { data: periods, error } = useQuery(creditedPeriodsQuery);
  return (
    <Page title="Absences et formations">
      <div className="grid gap-6">
        <p className="text-sm text-muted-foreground">
          Ces périodes comptent dans la recherche des 507 h. Les heures d’enseignement, elles, se
          saisissent comme un contrat.
        </p>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Ajouter une période</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CreditedPeriodForm />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Vos périodes</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {error && <FormError>{describeError(error)}</FormError>}
            {periods?.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucune période pour le moment.</p>
            )}
            {periods && periods.length > 0 && (
              <ul aria-label="Vos périodes" className="divide-y">
                {periods.map((period) => (
                  <PeriodItem key={period.id} period={period} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}

function PeriodItem({ period }: { period: CreditedPeriod }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  if (editing) {
    const close = () => {
      setEditing(false);
    };
    return (
      <li className="py-4">
        <CreditedPeriodForm period={period} onSaved={close} onCancel={close} />
      </li>
    );
  }
  const kind = periodKindLabels[period.kind];
  const dates = formatPeriod(period.startDate, period.endDate);
  return (
    <li className="flex min-h-16 flex-wrap items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="font-medium">{kind}</p>
        <p className="text-sm text-muted-foreground">
          {dates}
          {period.hours !== null && ` · ${formatDecimal(period.hours)} h`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="lg"
          aria-label={`Modifier : ${kind}, ${dates}`}
          onClick={() => {
            setEditing(true);
          }}
        >
          Modifier
        </Button>
        <DeletionButton
          label="Supprimer la période"
          shortLabel="Supprimer"
          description={`${kind}, ${dates} : cette période sera supprimée définitivement.`}
          onDelete={() => deleteCreditedPeriod(period.id)}
          onDeleted={() => client.invalidateQueries({ queryKey: creditedPeriodsQuery.queryKey })}
        />
      </div>
    </li>
  );
}
