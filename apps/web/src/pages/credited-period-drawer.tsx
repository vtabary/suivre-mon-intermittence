import { useQuery } from '@tanstack/react-query';
import { useLocation, useParams } from 'react-router';
import { CreditedPeriodForm } from '@/components/credited-period-form';
import { ItemDrawer } from '@/components/form-drawer';
import { PeriodDeletion } from '@/components/period-deletion';
import { creditedPeriodsQuery } from '@/lib/credited-periods';

/** Adds a period, or changes the one that the address names, over the list or the calendar. */
export function CreditedPeriodDrawer({ parent }: { parent: string }) {
  const { id } = useParams();
  const { search } = useLocation();
  const { data, error } = useQuery(creditedPeriodsQuery);
  return (
    <ItemDrawer
      id={id}
      items={data}
      error={error}
      addTitle="Ajouter une période"
      editTitle="Modifier la période"
      // The calendar below keeps its month.
      parent={parent + search}
    >
      {(period, close) => (
        <>
          <CreditedPeriodForm {...(period && { period })} onClose={close} />
          {period && <PeriodDeletion period={period} onClose={close} />}
        </>
      )}
    </ItemDrawer>
  );
}
