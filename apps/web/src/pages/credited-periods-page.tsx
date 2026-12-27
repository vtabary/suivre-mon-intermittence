import type { CreditedPeriod } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CreditedPeriodForm } from '@/components/credited-period-form';
import { DeletionButton } from '@/components/deletion-button';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { monthAddress, readPeriodParams } from '@/lib/calendar';
import {
  creditedPeriodsQuery,
  deleteCreditedPeriod,
  periodKindLabels,
} from '@/lib/credited-periods';
import { formatPeriod } from '@/lib/date';
import { formatDecimal } from '@/lib/number';

export function CreditedPeriodsPage() {
  const { data: periods, error } = useQuery(creditedPeriodsQuery);
  const [params] = useSearchParams();
  const { id, month } = readPeriodParams(params);
  const asked = periods?.find((period) => period.id === id);
  if (asked && month !== undefined) return <CalendarPeriod period={asked} month={month} />;
  return (
    <Page title="Absences et formations">
      <div className="grid gap-6">
        <p className="text-sm text-muted-foreground">
          Ces périodes comptent dans la recherche des 507 h. Les heures d’enseignement, elles, se
          saisissent comme un contrat. Tous les jours comptent, week-ends compris, et un jour
          présent dans deux absences ne compte qu’une fois. Choisissez une nature pour voir ses
          règles.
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

/** Period opened from a month of the calendar, which comes back once it is changed. */
function CalendarPeriod({ period, month }: { period: CreditedPeriod; month: string }) {
  const navigate = useNavigate();
  const address = monthAddress(month);
  return (
    <Page title="Modifier la période">
      <div className="grid gap-6">
        <Button asChild variant="outline" size="lg" className="justify-self-start">
          <Link to={address}>Retour au calendrier</Link>
        </Button>
        <Card>
          <CardContent>
            <CreditedPeriodForm period={period} onSaved={() => void navigate(address)} />
          </CardContent>
        </Card>
        <PeriodDeletion period={period} onLeave={() => navigate(address)} />
      </div>
    </Page>
  );
}

interface PeriodDeletionProps {
  period: CreditedPeriod;
  shortLabel?: string;
  /** Leaves a page that no longer exists once the list is up to date. */
  onLeave?: () => void | Promise<void>;
}

function PeriodDeletion({ period, onLeave, ...props }: PeriodDeletionProps) {
  const client = useQueryClient();
  const dates = formatPeriod(period.startDate, period.endDate);
  return (
    <DeletionButton
      label="Supprimer la période"
      description={`${periodKindLabels[period.kind]}, ${dates} : cette période sera supprimée définitivement.`}
      onDelete={() => deleteCreditedPeriod(period.id)}
      onDeleted={async () => {
        await onLeave?.();
        await client.invalidateQueries({ queryKey: creditedPeriodsQuery.queryKey });
      }}
      {...props}
    />
  );
}

function PeriodItem({ period }: { period: CreditedPeriod }) {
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
        <PeriodDeletion period={period} shortLabel="Supprimer" />
      </div>
    </li>
  );
}
