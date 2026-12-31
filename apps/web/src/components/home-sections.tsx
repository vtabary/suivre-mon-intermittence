import type { Progress } from '@smi/rules';
import type { Employer } from '@smi/schemas';
import { cn } from 'cn';
import { Link } from 'react-router';
import { PendingBadge } from '@/components/contract-badges';
import { Hint } from '@/components/hint';
import { Badge } from '@/components/ui/badge';
import { calendarPath } from '@/lib/calendar';
import { contractsPath, summarizeWork } from '@/lib/contracts';
import { listUpcoming, shortenPeriod } from '@/lib/home';
import { forecastAnnexe, formatHours, type AnnexeForecast } from '@/lib/progress';
import type { ProgressData } from '@/lib/use-progress';

export const titleClass = 'text-[1.375rem] leading-tight font-bold';
export const linkFocusClass = 'outline-none focus-visible:ring-[3px] focus-visible:ring-ring';

export interface ContractsProps {
  data: ProgressData;
  employers: Employer[];
}

export const nameOf = (employers: Employer[], id: string) =>
  employers.find((employer) => employer.id === id)?.name ?? 'Employeur inconnu';

/** The next contracts, with the dates that they still have. */
export function UpcomingSection({ data: { contracts, today }, employers }: ContractsProps) {
  const upcoming = listUpcoming(contracts, today, 3);
  return (
    <section aria-labelledby="upcoming">
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <h2 id="upcoming" className={titleClass}>
          Prochaines dates
        </h2>
        <Link
          to={calendarPath}
          className={cn(
            'shrink-0 rounded-sm text-sm font-medium text-primary underline underline-offset-4',
            linkFocusClass,
          )}
        >
          Voir le calendrier
        </Link>
      </div>
      {upcoming.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Aucune date prévue.</p>
      ) : (
        <ul aria-labelledby="upcoming" className="divide-y">
          {upcoming.map(({ contract, entries, first, last }) => {
            const { days, months } = shortenPeriod(first, last);
            return (
              <li key={contract.id}>
                <Link
                  to={`${contractsPath}/${contract.id}`}
                  className={cn(
                    'group flex items-center gap-3 rounded-sm py-3 sm:gap-4.5 text-[0.9375rem]',
                    linkFocusClass,
                  )}
                >
                  <span className="w-19 shrink-0">
                    <span className="block font-heading text-xl leading-tight font-bold tracking-tight">
                      {days}
                    </span>{' '}
                    <span className="block text-[0.8125rem] text-muted-foreground">{months}</span>
                  </span>
                  <span className="min-w-0 flex-1 break-words">
                    <span className="underline-offset-4 group-hover:underline">
                      {nameOf(employers, contract.employerId)}
                    </span>{' '}
                    <span className="block text-sm text-muted-foreground">{contract.label}</span>
                  </span>
                  <span className="grid shrink-0 justify-items-end gap-1 text-right max-[389px]:max-w-24">
                    <span className="font-semibold">{summarizeWork(entries)}</span>
                    {contract.status === 'pending' && (
                      <PendingBadge className="rounded-xl whitespace-normal" />
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Annexe that the next rights will belong to. */
export function AnnexeSection({ progress }: { progress: Progress }) {
  const forecasts = forecastAnnexe(progress);
  const [first] = forecasts;
  if (!first) return null;
  const isProvisional = progress.doneHours < progress.requiredHours;
  const isTied = forecasts.some(({ annexe }) => annexe === null);
  const hasChange = forecasts.length > 1;
  return (
    <section
      aria-labelledby="annexe"
      className="grid gap-3.5 rounded-xl border bg-card p-4.5 md:px-6 md:py-5.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="annexe" className={titleClass}>
          {hasChange ? 'Annexe de la prochaine année' : nameForecast(first)}
        </h2>
        {isProvisional && <Badge variant="outline">Provisoire</Badge>}
      </div>
      {hasChange && (
        <p className="text-sm text-muted-foreground">
          Vos dates prévues changent l’annexe de votre prochain droit.
        </p>
      )}
      {forecasts.map((forecast) => (
        <div key={forecast.basis} className="grid gap-2">
          <p className="text-sm text-muted-foreground">
            {forecast.basis}
            {hasChange && (
              <>
                {' : '}
                <strong className="font-semibold text-foreground">{nameAnnexe(forecast)}</strong>
              </>
            )}
          </p>
          <AnnexeShares forecast={forecast} />
        </div>
      ))}
      <div className="grid gap-1">
        {isTied && (
          <Hint>
            Égalité : les annexes 8 et 10 comptent autant d’heures, et la règle ne dit pas laquelle
            retenir. Demandez à France Travail.
          </Hint>
        )}
        {isProvisional && (
          <Hint>
            Provisoire : vos dates faites n’atteignent pas encore les{' '}
            {formatHours(progress.requiredHours)} exigées.
          </Hint>
        )}
        <Hint>
          L’annexe retenue est celle qui compte le plus d’heures sur la période de recherche.
          Chacune est comptée à part, avec ses propres plafonds mensuels : leur somme peut donc
          différer du total retenu. L’enseignement, les formations et les absences ne changent pas
          l’annexe.
        </Hint>
      </div>
    </section>
  );
}

const nameAnnexe = ({ annexe }: AnnexeForecast) =>
  annexe === null ? 'égalité' : `annexe ${String(annexe)}`;

const nameForecast = (forecast: AnnexeForecast) =>
  forecast.annexe === null
    ? 'Prochaine année : égalité'
    : `Prochaine année en ${nameAnnexe(forecast)}`;

function AnnexeShares({ forecast: { hoursByAnnexe } }: { forecast: AnnexeForecast }) {
  const shares = [
    { annexe: 10, name: 'artiste', color: 'bg-annex10' },
    { annexe: 8, name: 'technicien', color: 'bg-annex8-soft' },
  ] as const;
  return (
    <>
      <div aria-hidden="true" className="flex h-3.5 gap-0.75">
        {shares.map(
          ({ annexe, color }) =>
            hoursByAnnexe[annexe] > 0 && (
              <span
                key={annexe}
                className={cn('rounded-[0.3125rem]', color)}
                style={{ flexGrow: hoursByAnnexe[annexe] }}
              />
            ),
        )}
      </div>
      <ul className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[0.9375rem]">
        {shares.map(({ annexe, name, color }) => (
          <li key={annexe} className="flex items-center gap-2">
            <Swatch className={color} />
            <span>
              <strong className="font-semibold">{formatHours(hoursByAnnexe[annexe])}</strong> {name}
              , annexe {annexe}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Swatch({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn('size-3 shrink-0 rounded-[0.25rem]', className)} />;
}
