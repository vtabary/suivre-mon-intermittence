import type { CreditedPeriod } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { Outlet } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { FormError } from '@/components/form';
import { PeriodDeletion } from '@/components/period-deletion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { contractsPage } from '@/lib/contracts';
import {
  creditedPeriodsQuery,
  creditedPeriodsPath,
  periodKindLabels,
} from '@/lib/credited-periods';
import { formatPeriod } from '@/lib/date';
import { formatDecimal } from '@/lib/number';

export function CreditedPeriodsPage() {
  const { data: periods, error } = useQuery(creditedPeriodsQuery);
  return (
    <Page title="Absences et formations" parent={contractsPage}>
      <div className="grid gap-6">
        <p className="text-sm text-muted-foreground">
          Ces périodes comptent dans la recherche des 507 h. Les heures d’enseignement, elles, se
          saisissent comme un contrat. Tous les jours comptent, week-ends compris, et un jour
          présent dans deux absences ne compte qu’une fois. Choisissez une nature pour voir ses
          règles.
        </p>
        <ButtonLink
          size="lg"
          className="justify-self-start"
          to={`${creditedPeriodsPath}/nouvelle`}
          preventScrollReset
        >
          <PlusIcon />
          Ajouter une période
        </ButtonLink>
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
      <Outlet />
    </Page>
  );
}

function PeriodItem({ period }: { period: CreditedPeriod }) {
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
        <ButtonLink
          variant="outline"
          size="lg"
          to={`${creditedPeriodsPath}/${period.id}`}
          preventScrollReset
          aria-label={`Modifier : ${kind}, ${dates}`}
        >
          <PencilIcon />
          Modifier
        </ButtonLink>
        <PeriodDeletion period={period} shortLabel="Supprimer" />
      </div>
    </li>
  );
}
