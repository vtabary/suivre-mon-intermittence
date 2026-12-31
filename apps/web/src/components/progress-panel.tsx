import {
  addDays,
  CATCH_UP_HOURS,
  CATCH_UP_OPENINGS,
  DAILY_CACHET_HOURS,
  REFERENCE_PERIOD_DAYS,
  REQUIRED_HOURS,
  type Progress,
} from '@smi/rules';
import { countDays, type Entitlement } from '@smi/schemas';
import { cn } from 'cn';
import { DownloadIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { FormError } from '@/components/form';
import {
  doneFill,
  markerFill,
  missingFill,
  pendingFill,
  plannedFill,
  ProgressGauge,
} from '@/components/progress-gauge';
import { Button } from '@/components/ui/button';
import { statusLabels } from '@/lib/contracts';
import { downloadBlob } from '@/lib/download';
import { anniversaryOfRights, entitlementsPath, isGeneral } from '@/lib/entitlements';
import { forecastGeneral, generalEndTitle, type GeneralForecast } from '@/lib/general-end';
import { describeOption, optionOf } from '@/lib/option';
import { plural } from '@/lib/payments';
import {
  describeElapsed,
  elapsedPeriod,
  formatDate,
  formatHours,
  progressDetailPath,
  totalHours,
  type ElapsedPeriod,
} from '@/lib/progress';
import { drawProgress } from '@/lib/progress-image';
import type { ProgressData } from '@/lib/use-progress';

/** Hours done, planned, to be signed and missing for the next rights. On a phone, it follows the top bar. */
export function ProgressPanel({ data }: { data: ProgressData }) {
  const { progress, latest, today } = data;
  const { search, doneHours, plannedHours, pendingHours, missingHours } = progress;
  const forecast = forecastGeneral(data, latest);
  const elapsed = findElapsed(latest, forecast, today);
  const [hasImageFailed, setHasImageFailed] = useState(false);
  const saveImage = async () => {
    setHasImageFailed(false);
    try {
      const anniversary = anniversaryOfRights(latest);
      const isOver = anniversary === undefined || anniversary < today;
      const image = {
        progress,
        elapsed,
        today,
        anniversary: isOver ? undefined : anniversary,
        generalEnd: forecast?.end,
      };
      downloadBlob(`progression-${today}.png`, await drawProgress(image));
    } catch {
      setHasImageFailed(true);
    }
  };
  return (
    <section
      aria-labelledby="progress"
      className="-mx-5 grid gap-6 rounded-b-3xl bg-panel px-5 pt-6 pb-7 text-white md:mx-0 md:rounded-[1.25rem] md:p-8 xl:px-10 xl:py-9"
    >
      <div className="grid gap-2.5">
        <h2
          id="progress"
          className="text-3xl leading-[1.05] font-bold tracking-[-0.03em] text-balance xl:text-[2.5rem]"
        >
          {describeGoal(progress)}
        </h2>
        <Deadline data={data} />
        {missingHours > 0 && (
          <p className={noteClass}>
            Il manque l’équivalent de{' '}
            {plural(Math.ceil(missingHours / DAILY_CACHET_HOURS), 'cachet', 'cachets')} de{' '}
            {DAILY_CACHET_HOURS} h, hors plafonds mensuels.
          </p>
        )}
        {!search && (
          <p className={noteClass}>
            Aucun contrat d’annexe 8 ou 10 ne peut encore ouvrir ce droit.
          </p>
        )}
      </div>
      <div className="grid gap-2.5">
        <ProgressGauge progress={progress} elapsed={elapsed} />
        {forecast && (
          <p className={noteClass}>
            {generalEndTitle} :{' '}
            <strong className="font-semibold whitespace-nowrap text-white">
              {formatDate(forecast.end)}
            </strong>
          </p>
        )}
      </div>
      <dl
        className={cn(
          'grid gap-x-2 gap-y-4 md:gap-x-4',
          pendingHours > 0 ? 'grid-cols-2 lg:grid-cols-[repeat(4,auto)]' : 'grid-cols-3',
        )}
      >
        <Figure name="Faites" hours={doneHours} swatch={doneFill} />
        <Figure name="Prévues" hours={plannedHours} swatch={plannedFill} />
        {pendingHours > 0 && (
          <Figure name={statusLabels.pending} hours={pendingHours} swatch={pendingFill} />
        )}
        <Figure name="Manquantes" hours={missingHours} swatch={missingFill} />
      </dl>
      {elapsed && (
        <p className={cn('flex items-start gap-3', noteClass)}>
          <span aria-hidden="true" className={cn('mx-1 mt-0.5 h-4', markerFill)} />
          <span>{describeElapsed(elapsed, progress)}</span>
        </p>
      )}
      <CatchUpNotice progress={progress} />
      {hasImageFailed && (
        <div className="rounded-md bg-card p-3">
          <FormError>Votre navigateur n’a pas pu créer l’image.</FormError>
        </div>
      )}
      <div className="flex flex-wrap gap-2.5">
        {search && (
          <ButtonLink
            className="h-11 bg-panel-accent text-panel-accent-foreground hover:bg-panel-accent/90 focus-visible:ring-white"
            to={progressDetailPath}
            preventScrollReset
          >
            Voir le détail du calcul
          </ButtonLink>
        )}
        <Button
          className="h-11 border border-panel-border bg-transparent text-white hover:bg-white/10 focus-visible:ring-white"
          onClick={() => void saveImage()}
        >
          <DownloadIcon />
          Télécharger en image
        </Button>
      </div>
    </section>
  );
}

/**
 * Period that the marker shows: until the anniversary, or in the general scheme the days whose hours
 * will count at the expected end. The contract that opened the rights cuts them, as its hours are used.
 */
function findElapsed(
  latest: Entitlement | undefined,
  forecast: GeneralForecast | undefined,
  today: string,
): ElapsedPeriod | undefined {
  if (!latest || !forecast) return elapsedPeriod(latest, today);
  const { end } = forecast;
  const dayBefore = addDays(end, -REFERENCE_PERIOD_DAYS);
  const { contractEndDate } = latest;
  const period = elapsedPeriod(
    {
      contractEndDate: contractEndDate > dayBefore ? contractEndDate : dayBefore,
      anniversaryDate: end,
    },
    today,
  );
  return period && { ...period, isGeneral: true };
}

const noteClass = 'text-sm text-panel-foreground';

/** For example "avec vos dates prévues et en attente de signature". */
const nameDates = ({ plannedHours, pendingHours }: Progress) =>
  `vos dates ${[plannedHours > 0 && 'prévues', pendingHours > 0 && 'en attente de signature']
    .filter((name) => name !== false)
    .join(' et ')}`;

function describeGoal(progress: Progress): string {
  const { requiredHours, doneHours, missingHours } = progress;
  // The unit stays next to the number.
  if (missingHours > 0)
    return `Encore ${formatHours(missingHours).replace(' ', '\u00a0')} à trouver`;
  return doneHours >= requiredHours
    ? `${formatHours(requiredHours)} atteintes`
    : `${formatHours(requiredHours)} atteintes avec ${nameDates(progress)}`;
}

/** Tells when the hours are counted, and how many there will be. */
function Deadline({ data }: { data: ProgressData }) {
  const { progress, latest, today } = data;
  const { examination, search, requiredHours, plannedHours, pendingHours } = progress;
  const total = `${formatHours(totalHours(progress))} sur ${formatHours(requiredHours)}`;
  const lead =
    plannedHours + pendingHours > 0
      ? `Avec ${nameDates(progress)}, vous serez à ${total}`
      : `Sans nouvelle date, vous resterez à ${total}`;
  const textClass = 'text-pretty text-panel-foreground md:text-[1.0625rem]';
  if (latest && isGeneral(latest)) {
    return (
      <>
        <p className={textClass}>
          <strong className="font-semibold text-white">
            {describeOption(optionOf(data, latest), data).title}
          </strong>
        </p>
        <p className={noteClass}>
          Vous touchez le chômage du régime général : le droit d’option permet d’y renoncer pour un
          droit d’annexe 8 ou 10.{' '}
          <Link className="text-white underline underline-offset-4" to={entitlementsPath}>
            Voir les conditions
          </Link>
        </p>
      </>
    );
  }
  if (latest && examination > latest.anniversaryDate && latest.anniversaryDate >= today) {
    const left = countDays(today, latest.anniversaryDate) - 1;
    const when = left === 0 ? 'aujourd’hui' : `dans ${plural(left, 'jour', 'jours')}`;
    const isPostponed = countDays(latest.anniversaryDate, examination) > 2;
    return (
      <>
        <p className={textClass}>
          {lead} à votre date anniversaire, le{' '}
          <strong className="font-semibold whitespace-nowrap text-white">
            {formatDate(latest.anniversaryDate)}
          </strong>
          , {when}.
        </p>
        <p className={noteClass}>
          {isPostponed
            ? `Un contrat est en cours à cette date : l’examen de vos droits attend le ${formatDate(examination)}, et ses heures sont comptées.`
            : 'Vos droits sont examinés le lendemain.'}
        </p>
      </>
    );
  }
  const from = !search
    ? ''
    : examination === today
      ? ' Les heures sont comptées à ce jour.'
      : ` Les heures sont comptées au ${formatDate(examination)}, après votre dernier contrat prévu.`;
  return (
    <p className={textClass}>
      {latest
        ? `Votre date anniversaire est passée (${formatDate(latest.anniversaryDate)}). Si un nouveau droit a été ouvert, saisissez-le : ses heures ne peuvent pas servir une seconde fois.${from}`
        : `Aucun droit saisi : le calcul est celui d’une première ouverture. Si vous êtes déjà indemnisé, saisissez votre droit pour connaître votre date anniversaire.${from}`}
    </p>
  );
}

function CatchUpNotice({ progress: { catchUp } }: { progress: Progress }) {
  if (!catchUp) return null;
  const { openings, count } = catchUp;
  return (
    <p className="rounded-lg border border-panel-border p-3 text-sm text-panel-foreground">
      <strong className="text-white">Clause de rattrapage possible :</strong>{' '}
      {formatHours(count.hours)} à la date anniversaire, dates prévues comprises, signées ou non,
      soit entre {CATCH_UP_HOURS} et {REQUIRED_HOURS - 1} h. Il faut aussi {CATCH_UP_OPENINGS}{' '}
      droits ouverts, ou 2 535 h, en dix ans :{' '}
      {plural(openings, 'droit est saisi', 'droits sont saisis')} sur cette durée.
    </p>
  );
}

interface FigureProps {
  name: string;
  hours: number;
  swatch: string;
}

function Figure({ name, hours, swatch }: FigureProps) {
  return (
    <div className="grid min-w-0 content-between gap-1">
      <dt className="flex items-center gap-1.5 text-xs text-panel-foreground sm:gap-2 sm:text-sm">
        <span aria-hidden="true" className={cn('size-3.5 shrink-0 rounded-[0.25rem]', swatch)} />
        {name}
      </dt>
      <dd className="font-heading text-2xl leading-tight font-bold tracking-tight md:text-[1.75rem]">
        {formatHours(hours)}
      </dd>
    </div>
  );
}
