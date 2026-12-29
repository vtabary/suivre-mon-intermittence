import {
  ABSENCE_DAY_HOURS,
  CATCH_UP_HOURS,
  CATCH_UP_OPENINGS,
  DAILY_CACHET_HOURS,
  REQUIRED_HOURS,
  trackProgress,
  type CappedHours,
  type Progress,
  type RightsSearch,
} from '@smi/rules';
import { countDays, type Entitlement } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { BadgeCheckIcon, DownloadIcon, FileTextIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ActionsMenu } from '@/components/actions-menu';
import { ButtonLink } from '@/components/button-link';
import { AnnexeBadge } from '@/components/contract-badges';
import { FormError } from '@/components/form';
import { Hint } from '@/components/hint';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { annexeLabels, contractsPath, contractsQuery } from '@/lib/contracts';
import { creditedPeriodsQuery } from '@/lib/credited-periods';
import { formatMonth, formatPeriod, today } from '@/lib/date';
import { downloadBlob } from '@/lib/download';
import { entitlementsPath, entitlementsQuery } from '@/lib/entitlements';
import { plural } from '@/lib/payments';
import { profileQuery } from '@/lib/profile';
import {
  describeElapsed,
  describeProgress,
  elapsedPeriod,
  explainMonth,
  explainPeriod,
  forecastAnnexe,
  formatDate,
  formatHours,
  meterShares,
  progressDisclaimer,
  progressTitle,
  toCareer,
  type ElapsedPeriod,
} from '@/lib/progress';
import { drawProgress } from '@/lib/progress-image';

/** Hours done, planned and missing for the next rights, with the detail of the calculation. */
export function ProgressCards() {
  const contracts = useQuery(contractsQuery);
  const periods = useQuery(creditedPeriodsQuery);
  const entitlements = useQuery(entitlementsQuery);
  const profile = useQuery(profileQuery);
  const error = contracts.error ?? periods.error ?? entitlements.error ?? profile.error;
  if (error) return <FormError>{describeError(error)}</FormError>;
  if (!contracts.data || !periods.data || !entitlements.data || !profile.data) return <Loading />;

  const now = today();
  const career = toCareer({
    contracts: contracts.data,
    periods: periods.data,
    entitlements: entitlements.data,
    profile: profile.data,
  });
  const latest = entitlements.data[0];
  const progress = trackProgress(now, career, latest?.anniversaryDate ?? null);
  return (
    <>
      <SummaryCard progress={progress} latest={latest} today={now} />
      <AnnexeCard progress={progress} />
      {progress.search && (
        <DetailCard
          search={progress.search}
          openings={career.openings}
          isAgeKnown={profile.data.birthDate !== null}
        />
      )}
    </>
  );
}

const Disclaimer = () => <p className="text-sm text-muted-foreground">{progressDisclaimer}</p>;

interface SummaryCardProps {
  progress: Progress;
  /** Rights that the next ones will replace. */
  latest: Entitlement | undefined;
  today: string;
}

function SummaryCard({ progress, latest, today }: SummaryCardProps) {
  const { search, requiredHours, doneHours, plannedHours, missingHours } = progress;
  const elapsed = elapsedPeriod(latest, today);
  const [hasImageFailed, setHasImageFailed] = useState(false);
  const saveImage = async () => {
    setHasImageFailed(false);
    try {
      const anniversary = latest?.anniversaryDate;
      const isOver = anniversary === undefined || anniversary < today;
      const image = { progress, elapsed, today, anniversary: isOver ? undefined : anniversary };
      downloadBlob(`progression-${today}.png`, await drawProgress(image));
    } catch {
      setHasImageFailed(true);
    }
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{progressTitle}</h2>
        </CardTitle>
        <CardDescription>
          <Deadline progress={progress} latest={latest} today={today} />
        </CardDescription>
        <CardAction>
          <ActionsMenu label="Actions sur vos heures">
            <DropdownMenuItem onClick={() => void saveImage()}>
              <DownloadIcon />
              Télécharger en image (PNG)
            </DropdownMenuItem>
          </ActionsMenu>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4">
        {hasImageFailed && <FormError>Votre navigateur n’a pas pu créer l’image.</FormError>}
        {missingHours === 0 && (
          <Badge className="justify-self-start">
            {doneHours >= requiredHours
              ? `${formatHours(requiredHours)} atteintes`
              : `${formatHours(requiredHours)} atteintes avec les dates prévues`}
          </Badge>
        )}
        <Meter progress={progress} elapsed={elapsed} />
        <dl className="grid grid-cols-3 gap-2">
          <Figure name="Faites" hours={doneHours} swatch={doneFill} />
          <Figure name="Prévues" hours={plannedHours} swatch={plannedFill} />
          <Figure name="Manquantes" hours={missingHours} swatch="bg-muted" />
        </dl>
        <p className="text-sm">{describeProgress(progress)}</p>
        {elapsed && (
          <p className="flex items-start gap-2 text-sm">
            <span aria-hidden="true" className={cn('mx-1 mt-0.5 h-4', markerFill)} />
            <span>{describeElapsed(elapsed, progress)}</span>
          </p>
        )}
        {!search && (
          <p className="text-sm text-muted-foreground">
            Aucun contrat d’annexe 8 ou 10 ne peut encore ouvrir ce droit.
          </p>
        )}
        <CatchUpNotice progress={progress} />
        <Hint>
          « Faites » : les jours passés. « Prévues » : aujourd’hui et les jours à venir, même si le
          contrat attend une signature. « Manquantes » : ce qu’il restera à trouver une fois les
          dates prévues faites. Un contrat ne compte que s’il est terminé avant l’examen de vos
          droits.
        </Hint>
        <div className="flex flex-wrap gap-2">
          <ButtonLink variant="outline" size="lg" to={contractsPath}>
            <FileTextIcon />
            Voir les contrats
          </ButtonLink>
          <ButtonLink variant="outline" size="lg" to={entitlementsPath}>
            <BadgeCheckIcon />
            {latest ? 'Voir les droits' : 'Saisir votre droit'}
          </ButtonLink>
        </div>
      </CardContent>
      <CardFooter>
        <Disclaimer />
      </CardFooter>
    </Card>
  );
}

/** Tells when the hours are counted. */
function Deadline({ progress: { examination, search }, latest, today }: SummaryCardProps) {
  if (latest && examination > latest.anniversaryDate && latest.anniversaryDate >= today) {
    const left = countDays(today, latest.anniversaryDate) - 1;
    const isPostponed = countDays(latest.anniversaryDate, examination) > 2;
    return (
      <>
        Date anniversaire : {formatDate(latest.anniversaryDate)} (
        {left === 0 ? 'aujourd’hui' : `dans ${plural(left, 'jour', 'jours')}`}).{' '}
        {isPostponed
          ? `Un contrat est en cours à cette date : l’examen de vos droits attend le ${formatDate(examination)}.`
          : 'Vos droits sont examinés le lendemain.'}
      </>
    );
  }
  const from = !search
    ? ''
    : examination === today
      ? ' Les heures sont comptées à ce jour.'
      : ` Les heures sont comptées au ${formatDate(examination)}, après votre dernier contrat prévu.`;
  return latest ? (
    <>
      Votre date anniversaire est passée ({formatDate(latest.anniversaryDate)}). Si un nouveau droit
      a été ouvert, saisissez-le : ses heures ne peuvent pas servir une seconde fois.{from}
    </>
  ) : (
    <>
      Aucun droit saisi : le calcul est celui d’une première ouverture. Si vous êtes déjà indemnisé,
      saisissez votre droit pour connaître votre date anniversaire.{from}
    </>
  );
}

function CatchUpNotice({ progress: { catchUp } }: { progress: Progress }) {
  if (!catchUp) return null;
  const { openings, count } = catchUp;
  return (
    <p className="rounded-lg border p-3 text-sm">
      <strong>Clause de rattrapage possible :</strong> {formatHours(count.hours)} à la date
      anniversaire, dates prévues comprises, soit entre {CATCH_UP_HOURS} et {REQUIRED_HOURS - 1} h.
      Il faut aussi {CATCH_UP_OPENINGS} droits ouverts, ou 2 535 h, en dix ans :{' '}
      {plural(openings, 'droit est saisi', 'droits sont saisis')} sur cette durée.
    </p>
  );
}

// Same convention as the calendar: filled once done, dashed until then.
const doneFill = 'bg-primary';
const plannedFill = 'border border-dashed border-primary bg-primary/25';

// White on the hours done, with an outline that keeps it visible on the rest of the bar.
const markerFill = 'w-1 shrink-0 rounded-full bg-white ring-2 ring-slate-900';

interface MeterProps {
  progress: Progress;
  /** Without it, the bar has no marker. */
  elapsed: ElapsedPeriod | undefined;
}

/**
 * Share of the required hours, with a marker for the share of the period that is over. The texts
 * below say the same to screen readers.
 */
function Meter({ progress, elapsed }: MeterProps) {
  const { done, planned } = meterShares(progress);
  const parts: [string, number][] = [
    [doneFill, done],
    [plannedFill, planned],
  ];
  return (
    <div aria-hidden="true" className="relative">
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-sm bg-muted">
        {parts.map(
          ([fill, width]) =>
            width > 0 && (
              <span
                key={fill}
                className={cn('rounded-sm', fill)}
                style={{ width: `${String(width)}%` }}
              />
            ),
        )}
      </div>
      {elapsed && (
        <span
          data-slot="elapsed-marker"
          className={cn('absolute -inset-y-1 -translate-x-1/2', markerFill)}
          style={{ left: `${String(elapsed.share)}%` }}
        />
      )}
    </div>
  );
}

interface FigureProps {
  name: string;
  hours: number;
  swatch: string;
}

function Figure({ name, hours, swatch }: FigureProps) {
  return (
    <div className="grid min-w-0 content-start gap-1">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
        <span aria-hidden="true" className={cn('size-3 shrink-0 rounded-sm', swatch)} />
        {name}
      </dt>
      <dd className="text-xl font-semibold sm:text-3xl">{formatHours(hours)}</dd>
    </div>
  );
}

/** Annexe that the next rights will belong to. */
function AnnexeCard({ progress }: { progress: Progress }) {
  const forecasts = forecastAnnexe(progress);
  if (forecasts.length === 0) return null;
  const isProvisional = progress.doneHours < progress.requiredHours;
  const isTied = forecasts.some(({ annexe }) => annexe === null);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <h2>Annexe de la prochaine année</h2>
          {isProvisional && <Badge variant="outline">Provisoire</Badge>}
        </CardTitle>
        <CardDescription>
          {forecasts.length > 1
            ? 'Vos dates prévues changent l’annexe de votre prochain droit.'
            : 'Celle dont dépendra votre prochain droit.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <dl aria-label="Annexe de la prochaine année" className="grid gap-4 sm:grid-cols-2">
          {forecasts.map(({ basis, annexe, split }) => (
            <div key={basis} className="grid content-start gap-1">
              <dt className="text-sm text-muted-foreground">{basis}</dt>
              <dd className="grid justify-items-start gap-1 text-sm">
                {annexe === null ? (
                  <Badge variant="outline">Égalité</Badge>
                ) : (
                  <AnnexeBadge annexe={annexe === 10 ? '10' : '8'} />
                )}
                <span>{split}</span>
              </dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-1">
          {isTied && (
            <Hint>
              Égalité : les annexes 8 et 10 comptent autant d’heures, et la règle ne dit pas
              laquelle retenir. Demandez à France Travail.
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
      </CardContent>
      <CardFooter>
        <Disclaimer />
      </CardFooter>
    </Card>
  );
}

interface DetailCardProps {
  search: RightsSearch;
  openings: string[];
  isAgeKnown: boolean;
}

/** Shows how the hours are counted, month by month. Folded at first: few people need it. */
function DetailCard({ search, openings, isAgeKnown }: DetailCardProps) {
  const { period, count } = search;
  const { months, teaching, training, absences, annexe, capAnnexe } = count;
  return (
    <Card>
      <CardContent>
        <Accordion>
          <AccordionItem>
            <AccordionTrigger className="min-h-11 items-center py-0 text-base font-semibold">
              Détail du calcul
            </AccordionTrigger>
            <AccordionContent className="grid gap-4 pt-2 pb-0 [&_p:not(:last-child)]:mb-0">
              <p className="text-muted-foreground">
                Période de recherche : {formatPeriod(period.start, period.end)}, dates prévues
                comprises.
              </p>
              <div className="grid gap-1">
                {explainPeriod(search, openings).map((line) => (
                  <Hint key={line}>{line}</Hint>
                ))}
              </div>
              <ul aria-label="Détail des heures" className="divide-y text-sm">
                {months.map((month) => (
                  <DetailItem
                    key={month.month}
                    name={formatMonth(month.month)}
                    hours={month.hours}
                    detail={`${formatHours(month.workedHours)} saisies · plafond ${formatHours(month.cap)}`}
                  >
                    {explainMonth(month, period, count).map((line) => (
                      <Hint key={line}>{line}</Hint>
                    ))}
                  </DetailItem>
                ))}
                <CappedItem name="Enseignement" value={teaching}>
                  {!isAgeKnown && (
                    <Hint>
                      Le plafond dépend de votre âge : indiquez votre date de naissance dans les
                      réglages.
                    </Hint>
                  )}
                </CappedItem>
                <CappedItem name="Formations" value={training}>
                  <Hint>
                    Plafond : deux tiers des heures exigées, moins les heures d’enseignement
                    retenues.
                  </Hint>
                </CappedItem>
                {absences.days > 0 && (
                  <DetailItem
                    name="Absences"
                    hours={absences.hours}
                    detail={`${plural(absences.days, 'jour', 'jours')} × ${String(ABSENCE_DAY_HOURS)} h`}
                  />
                )}
                <li className="flex justify-between gap-4 pt-3 font-medium">
                  <span>Total retenu</span>
                  <span>{formatHours(count.hours)}</span>
                </li>
              </ul>
              {months.length > 0 && (
                <Hint>
                  {annexe === null
                    ? `Les annexes 8 et 10 comptent autant d’heures : la règle ne dit pas laquelle retenir. Le total le plus bas est affiché, avec les plafonds de l’annexe ${String(capAnnexe)}.`
                    : `Plafonds mensuels : ceux de l’${annexeLabels[capAnnexe === 10 ? '10' : '8'].replace('Annexe', 'annexe')}, qui compte le plus d’heures. Ils s’appliquent à toutes les heures des annexes 8 et 10.`}{' '}
                  Un cachet compte pour {DAILY_CACHET_HOURS} h. Des heures qui couvrent plusieurs
                  jours comptent toutes à leur premier jour.
                </Hint>
              )}
              <Disclaimer />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}

interface DetailItemProps {
  name: string;
  hours: number;
  detail: string;
  children?: ReactNode;
}

function DetailItem({ name, hours, detail, children }: DetailItemProps) {
  return (
    <li className="grid gap-1 py-3 first:pt-0">
      <p className="flex justify-between gap-4 font-medium">
        <span className="first-letter:uppercase">{name}</span>
        <span>{formatHours(hours)}</span>
      </p>
      <p className="text-muted-foreground">{detail}</p>
      {children}
    </li>
  );
}

interface CappedItemProps {
  name: string;
  value: CappedHours;
  children: ReactNode;
}

/** Only shown when there is something to count. */
function CappedItem({ name, value: { declaredHours, cap, hours }, children }: CappedItemProps) {
  if (declaredHours === 0) return null;
  return (
    <DetailItem
      name={name}
      hours={hours}
      detail={`${formatHours(declaredHours)} saisies · plafond ${formatHours(cap)}`}
    >
      {children}
    </DetailItem>
  );
}
