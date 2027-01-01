import type { Annexe, Contract } from '@smi/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import { useState } from 'react';
import { DeletionButton } from '@/components/deletion-button';
import { Button } from '@/components/ui/button';
import {
  contractsQuery,
  deleteContract,
  isPast,
  shortAnnexeLabels,
  summarizeWork,
} from '@/lib/contracts';
import { formatPeriod } from '@/lib/date';
import { plural } from '@/lib/payments';

/** Contracts that are shown at first. */
const firstCount = 3;

const annexeFills: Record<Annexe, string> = {
  '10': 'bg-annex10',
  '8': 'bg-annex8',
  teaching: 'bg-soft-foreground',
  general: 'bg-soft-foreground',
};

interface OnboardingContractListProps {
  /** The latest first. */
  contracts: Contract[];
  /** Names of the employers. */
  names: Map<string, string>;
  today: string;
}

/** Contracts that were already added. */
export function OnboardingContractList({ contracts, names, today }: OnboardingContractListProps) {
  const client = useQueryClient();
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? contracts : contracts.slice(0, firstCount);
  return (
    <section aria-labelledby="added" className="grid gap-2">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <h2 id="added" className="text-xl leading-tight font-bold">
          {plural(contracts.length, 'contrat ajouté', 'contrats ajoutés')}
        </h2>
        {contracts.length > firstCount && (
          <Button
            type="button"
            variant="link"
            className="h-11 px-1 text-[0.9375rem]"
            onClick={() => {
              setShowsAll(!showsAll);
            }}
          >
            {showsAll ? 'Réduire la liste' : `Voir les ${String(contracts.length)} contrats`}
          </Button>
        )}
      </div>
      <ul aria-labelledby="added">
        {shown.map((contract) => {
          const { id, annexe, employerId, startDate, endDate, entries } = contract;
          const employer = names.get(employerId) ?? 'Employeur inconnu';
          const period = formatPeriod(startDate, endDate);
          return (
            <li
              key={id}
              className="flex min-h-13 items-center gap-3 border-t py-1.5 text-[0.9375rem]"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'w-2.5 shrink-0 self-stretch rounded-sm xl:h-3 xl:w-3 xl:self-center',
                  annexeFills[annexe],
                )}
              />
              <div className="grid min-w-0 flex-1 break-words xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)] xl:items-center xl:gap-3">
                <strong className="font-semibold xl:order-2">{employer}</strong>
                <span className="text-sm text-muted-foreground xl:text-[0.9375rem] xl:text-foreground">
                  {period}
                </span>
                <span className="text-sm text-muted-foreground xl:order-3">
                  {shortAnnexeLabels[annexe]}
                </span>
              </div>
              <p className="text-right whitespace-nowrap">
                <span className="block font-semibold">{summarizeWork(entries)}</span>
                <span className="block text-sm text-muted-foreground">
                  {isPast(contract, today) ? 'Fait' : 'Prévu'}
                </span>
              </p>
              <DeletionButton
                isCompact
                label={`Supprimer ${employer}, ${period}`}
                description="Le contrat et ses dates seront supprimés. L’employeur est gardé."
                onDelete={() => deleteContract(id)}
                onDeleted={() => client.invalidateQueries({ queryKey: contractsQuery.queryKey })}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
