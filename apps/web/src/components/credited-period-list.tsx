import type { CreditedPeriod, Entitlement } from '@smi/schemas';
import { AddressedItem, AddressedList } from '@/components/addressed-list';
import { creditedPeriodsPath, periodKindLabels } from '@/lib/credited-periods';
import { formatPeriod } from '@/lib/date';
import { formatDate, formatHours } from '@/lib/progress';

interface CreditedPeriodListProps {
  periods: CreditedPeriod[];
  /** Latest rights: what comes before the end of their contract cannot open others. */
  latest: Entitlement | undefined;
}

export function CreditedPeriodList({ periods, latest }: CreditedPeriodListProps) {
  const isUsed = ({ endDate }: CreditedPeriod) =>
    latest !== undefined && endDate <= latest.contractEndDate;
  return (
    <AddressedList
      id="credited-periods"
      title="Absences et formations"
      addLabel="Ajouter une période"
      addPath={`${creditedPeriodsPath}/nouvelle`}
      emptyText="Aucune période pour le moment."
      notes={
        <>
          <p>
            Ces périodes comptent dans la recherche des 507 h, week-ends compris. Les heures
            d’enseignement, elles, se saisissent comme un contrat.
          </p>
          {latest && periods.some(isUsed) && (
            <p>
              Celles qui sont terminées au plus tard le {formatDate(latest.contractEndDate)}, fin de
              contrat retenue pour votre dernier droit, ne comptent plus dans vos heures actuelles.
            </p>
          )}
        </>
      }
    >
      {periods.map(({ id, kind, startDate, endDate, hours }) => {
        const dates = formatPeriod(startDate, endDate);
        return (
          <AddressedItem
            key={id}
            title={periodKindLabels[kind]}
            detail={hours === null ? dates : `${dates}, ${formatHours(hours)}`}
            to={`${creditedPeriodsPath}/${id}`}
            name={`${periodKindLabels[kind]}, ${dates}`}
          />
        );
      })}
    </AddressedList>
  );
}
