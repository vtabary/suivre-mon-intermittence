import type { Contract } from '@smi/schemas';
import { cn } from 'cn';
import { useId } from 'react';
import { columnsClass, ContractItem, type ListProps } from '@/components/contract-item';
import { yearOf } from '@/lib/calendar';
import { summarizeWork } from '@/lib/contracts';
import { describeGross, listEntries, plural, sumUp } from '@/lib/payments';

interface ContractSectionProps extends ListProps {
  title: string;
  /** Name of the last column. */
  statusTitle: string;
  contracts: Contract[];
}

/** Contracts under a title with their totals, by year when there are several. */
export function ContractSection({ title, statusTitle, contracts, ...props }: ContractSectionProps) {
  const id = useId();
  if (contracts.length === 0) return null;
  const years = [...Map.groupBy(contracts, ({ startDate }) => yearOf(startDate))];
  const entries = listEntries(contracts, props.today);
  return (
    <section aria-labelledby={id}>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        <h2 id={id} className="text-xl leading-tight font-bold">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground md:text-[0.9375rem]">
          {[
            plural(contracts.length, 'contrat', 'contrats'),
            summarizeWork(entries.map(({ entry }) => entry)),
            describeGross(sumUp(entries)),
          ].join(' · ')}
        </p>
      </div>
      {/* Each contract is read as a whole: the names of the columns only help the eyes. */}
      <div
        aria-hidden="true"
        className={cn(
          'border-b border-border-strong px-2.5 pb-2 text-[0.8125rem] font-medium text-muted-foreground max-xl:hidden xl:grid',
          columnsClass,
        )}
      >
        <span>Dates</span>
        <span>Employeur</span>
        <span>Annexe</span>
        <span className="text-right">Travail</span>
        <span className="text-right">Brut</span>
        <span className="pl-3">{statusTitle}</span>
      </div>
      {years.map(([year, own]) => (
        <div key={year}>
          {years.length > 1 && (
            <h3
              id={`${id}-${year}`}
              className="border-b px-2.5 pt-5 pb-2 font-heading text-base font-bold text-soft-foreground max-xl:px-0"
            >
              {year}
            </h3>
          )}
          <ul aria-labelledby={years.length > 1 ? `${id}-${year}` : id}>
            {own.map((contract) => (
              <ContractItem key={contract.id} contract={contract} {...props} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
