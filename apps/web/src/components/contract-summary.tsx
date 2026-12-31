import { REQUIRED_HOURS, type Progress } from '@smi/rules';
import type { Contract } from '@smi/schemas';
import type { ReactNode } from 'react';
import { hoursOf } from '@/lib/contract-draft';
import { summarizeWork } from '@/lib/contracts';
import { formatPeriod } from '@/lib/date';
import { anniversaryOfRights } from '@/lib/entitlements';
import { formatCents } from '@/lib/number';
import { plural } from '@/lib/payments';
import { formatDate, formatHours, totalHours } from '@/lib/progress';
import { useProgress, type ProgressData } from '@/lib/use-progress';

interface ContractSummaryProps {
  /** Contract as it would be saved. Its bounds are empty while they are unknown. */
  contract: Contract;
  /** Buttons and errors of the form. */
  children: ReactNode;
}

/** What a contract being typed amounts to, and what it brings to the next rights. */
export function ContractSummary({ contract, children }: ContractSummaryProps) {
  const { data } = useProgress();
  const { entries, startDate, endDate } = contract;
  const isKnown = entries.length > 0 && startDate !== '' && startDate <= endDate;
  const gross = entries.reduce((total, { grossCents }) => total + (grossCents ?? 0), 0);
  const isGrossKnown = entries.every(({ grossCents }) => grossCents !== null);
  return (
    <section
      aria-label="Résumé du contrat"
      data-slot="bottom-summary"
      className="sticky bottom-0 z-10 -mx-5 mt-auto grid gap-4 rounded-t-[1.25rem] bg-panel px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-white md:-mx-[clamp(1.25rem,3.5vw,3.5rem)] md:px-[clamp(1.25rem,3.5vw,3.5rem)] xl:top-9 xl:bottom-auto xl:mx-0 xl:mt-0 xl:gap-6 xl:rounded-[1.25rem] xl:p-6 [@media(max-height:36rem)]:static"
    >
      <div className="flex justify-between gap-4">
        <div className="min-w-0">
          <p role="status" className="font-semibold">
            {entries.length === 0 ? 'Aucune date' : describeWork(entries)}
          </p>
          <p className={noteClass}>
            {isKnown ? formatPeriod(startDate, endDate) : 'Choisissez au moins un jour.'}
          </p>
        </div>
        {entries.length > 0 && (
          <p className="text-right font-semibold">
            {isGrossKnown ? (
              <span className="whitespace-nowrap">{formatCents(gross)}</span>
            ) : (
              <span className="text-sm font-normal text-panel-foreground">brut à compléter</span>
            )}
          </p>
        )}
      </div>
      {data && <Outcome data={data} contract={isKnown ? contract : undefined} />}
      {children}
    </section>
  );
}

const noteClass = 'text-sm text-panel-foreground';

/** For example "2 cachets · 7,5 h, soit 31,5 h". */
function describeWork(entries: Contract['entries']): string {
  const hasCachet = entries.some(({ basis }) => basis === 'day');
  const total = formatHours(hoursOf(entries));
  return hasCachet
    ? `${summarizeWork(entries)}, soit ${total}`
    : `${plural(entries.length, 'date', 'dates')} · ${total}`;
}

interface OutcomeProps {
  data: ProgressData;
  /** Missing while nothing can be counted. */
  contract: Contract | undefined;
}

/** Hours for the next rights, with the share that the contract brings. */
function Outcome({ data, contract }: OutcomeProps) {
  const others = data.contracts.filter(({ id }) => id !== contract?.id);
  const before = data.progressWith(others);
  const after = contract ? data.progressWith([...others, contract]) : before;
  const total = totalHours(after);
  const share = (hours: number) =>
    (Math.min(hours, after.requiredHours) / after.requiredHours) * 100;
  const kept = share(Math.min(totalHours(before), total));
  return (
    <div className="grid gap-2">
      <p className="font-heading text-[1.375rem] leading-tight font-bold tracking-tight xl:text-3xl">
        {after.missingHours > 0
          ? `${formatHours(total)} sur ${String(after.requiredHours)}`
          : `${formatHours(after.requiredHours)} atteintes`}
      </p>
      <div
        aria-hidden="true"
        className="flex h-3 gap-0.5 overflow-hidden rounded-[0.3rem] bg-panel-track"
      >
        {kept > 0 && <span className="bg-panel-foreground" style={{ width: `${String(kept)}%` }} />}
        {share(total) > kept && (
          <span className="bg-panel-accent" style={{ width: `${String(share(total) - kept)}%` }} />
        )}
      </div>
      {explainOutcome(data, before, after, contract).map((line) => (
        <p key={line} className={noteClass}>
          {line}
        </p>
      ))}
    </div>
  );
}

function explainOutcome(
  { latest, today }: ProgressData,
  before: Progress,
  after: Progress,
  contract: Contract | undefined,
): string[] {
  const lines: string[] = [];
  if (contract?.annexe === 'general') {
    lines.push(`Le régime général ne compte pas dans les ${String(REQUIRED_HOURS)} h.`);
  } else if (contract) {
    const own = hoursOf(contract.entries);
    const added = Math.max(totalHours(after) - totalHours(before), 0);
    if (added < own) {
      lines.push(
        `Ce contrat ajoute ${formatHours(added)} sur ${formatHours(own)} : le reste dépasse un plafond, ou tombe hors de la période de calcul.`,
      );
    }
  }
  const anniversary = anniversaryOfRights(latest);
  const isAhead = anniversary !== undefined && anniversary >= today;
  if (isAhead && after.examination > before.examination) {
    lines.push(
      `Ce contrat dépasse votre date anniversaire : l’examen de vos droits serait reporté au ${formatDate(after.examination)}.`,
    );
  }
  lines.push(
    after.missingHours === 0
      ? 'De quoi ouvrir vos droits, si toutes les dates prévues sont faites.'
      : isAhead
        ? `Il manquera encore ${formatHours(after.missingHours)} pour le ${formatDate(after.examination > before.examination ? after.examination : anniversary)}.`
        : `Il manquera encore ${formatHours(after.missingHours)}.`,
  );
  return lines;
}
