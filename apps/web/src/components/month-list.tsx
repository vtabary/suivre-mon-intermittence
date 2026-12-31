import type { GeneralMonth, ProjectedMonth } from '@smi/rules';
import type { ReactNode } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { formatMonth } from '@/lib/date';
import { formatCents } from '@/lib/number';
import { formatDays } from '@/lib/waiting';

interface MonthListProps<Month> {
  months: Month[];
  today: string;
  /** Shows how a month is calculated. */
  renderDetail: (month: Month) => ReactNode;
}

/** Lists what each month pays. Only the current one is unfolded at first. */
export function MonthList<Month extends ProjectedMonth | GeneralMonth>({
  months,
  today,
  renderDetail,
}: MonthListProps<Month>) {
  return (
    <Accordion multiple defaultValue={[today.slice(0, 7)]}>
      {months.map((month) => (
        <AccordionItem key={month.month} value={month.month}>
          <AccordionTrigger className="min-h-12 items-center gap-3 py-2">
            <span className="flex flex-1 flex-wrap justify-between gap-x-4">
              <span className="first-letter:uppercase">{formatMonth(month.month)}</span>
              <span>
                <span className="font-normal text-muted-foreground">
                  {formatDays(month.paidDays)} ·{' '}
                </span>
                {formatCents(month.netCents)} net
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent>{renderDetail(month)}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
