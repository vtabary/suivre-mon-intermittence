import type { Annexe, CreditedPeriodKind } from '@smi/schemas';
import { cn } from 'cn';
import { CircleAlertIcon, CircleCheckIcon, CircleIcon, FlagIcon } from 'lucide-react';
import { annexeColors } from '@/components/contract-badges';
import { annexeLabels } from '@/lib/contracts';
import { periodKindLabels } from '@/lib/credited-periods';
import type { PaymentState } from '@/lib/payments';

const shortAnnexes: Record<Annexe, string> = {
  '10': 'A10',
  '8': 'A8',
  teaching: 'Ens',
  general: 'Gén',
};

const shortKinds: Record<CreditedPeriodKind, string> = {
  sickness: 'Mal',
  contractSickness: 'Mal',
  maternity: 'Mat',
  adoption: 'Ado',
  workAccident: 'AT',
  longTermIllness: 'ALD',
  training: 'For',
};

const absenceColor = 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100';
const trainingColor = 'bg-teal-100 text-teal-900 dark:bg-teal-900 dark:text-teal-100';

/** Filled once the day is over, only outlined until then. */
const fillColors = (color: string, done: boolean) =>
  cn(
    'border bg-secondary text-secondary-foreground',
    color,
    done ? 'border-transparent' : 'border-dashed border-current bg-transparent dark:bg-transparent',
  );

export const markColors = (annexe: Annexe, done: boolean) => fillColors(annexeColors[annexe], done);
export const periodColors = (kind: CreditedPeriodKind, done: boolean) =>
  fillColors(kind === 'training' ? trainingColor : absenceColor, done);

const markClass =
  'flex min-w-0 items-center justify-center gap-0.5 rounded-sm px-0.5 text-[0.6875rem] leading-4 font-medium max-[359px]:gap-px max-[359px]:px-0 max-[359px]:text-[0.625rem] sm:justify-start sm:gap-1 sm:px-1 sm:text-xs';

const paymentIcons = {
  paid: [CircleCheckIcon, 'text-green-700 dark:text-green-300'],
  late: [CircleAlertIcon, 'text-red-700 dark:text-red-300'],
  upcoming: [CircleIcon, ''],
} as const satisfies Record<PaymentState, unknown>;

export function PaymentIcon({ state }: { state: PaymentState }) {
  const [Icon, color] = paymentIcons[state];
  return <Icon aria-hidden="true" className={cn('size-3 shrink-0 max-[359px]:size-2.5', color)} />;
}

interface EntryMarkProps {
  annexe: Annexe;
  done: boolean;
  payment?: PaymentState;
  /** Only shown where there is enough room for it. */
  name?: string;
}

/** Entry in a day of the calendar. The day itself describes it to screen readers. */
export function EntryMark({ annexe, done, payment, name }: EntryMarkProps) {
  return (
    <span className={cn(markClass, markColors(annexe, done))}>
      {payment && <PaymentIcon state={payment} />}
      <span className="shrink-0">{shortAnnexes[annexe]}</span>
      {name !== undefined && <span className="hidden truncate font-normal sm:inline">{name}</span>}
    </span>
  );
}

/** Absence or training in a day of the calendar. Its whole name needs more room. */
export function PeriodMark({ kind, done }: { kind: CreditedPeriodKind; done: boolean }) {
  return (
    <span className={cn(markClass, periodColors(kind, done))}>
      <span className="sm:hidden">{shortKinds[kind]}</span>
      <span className="hidden truncate sm:inline">{periodKindLabels[kind]}</span>
    </span>
  );
}

/** Last day of the latest rights. */
export function AnniversaryMark() {
  return (
    <span className={cn(markClass, 'bg-primary text-primary-foreground')}>
      <FlagIcon aria-hidden="true" className="size-3 shrink-0" />
      <span className="hidden truncate sm:inline">Anniv.</span>
    </span>
  );
}

/** Day of a contract without any entry. */
export const contractDayColor = 'bg-muted';

const paymentLabels: [PaymentState, string][] = [
  ['paid', 'Payée'],
  ['late', 'À payer, contrat passé'],
  ['upcoming', 'À payer, contrat en cours ou à venir'],
];

/** Explains the marks of the month. */
export function CalendarLegend() {
  return (
    <ul
      aria-label="Légende"
      className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground [&>li]:flex [&>li]:items-center [&>li]:gap-1.5"
    >
      {(['10', '8', 'teaching', 'general'] as const).map((annexe) => (
        <li key={annexe}>
          <EntryMark annexe={annexe} done />
          {annexeLabels[annexe]}
        </li>
      ))}
      {(['maternity', 'training'] as const).map((kind) => (
        <li key={kind}>
          <span aria-hidden="true" className={cn('h-4 w-6 rounded-sm', periodColors(kind, true))} />
          {kind === 'training' ? 'Formation' : 'Absence'}
        </li>
      ))}
      <li>
        <span aria-hidden="true" className="h-4 w-6 rounded-sm bg-muted-foreground/40" />
        Date passée
      </li>
      <li>
        <span
          aria-hidden="true"
          className="h-4 w-6 rounded-sm border border-dashed border-current"
        />
        Aujourd’hui ou à venir
      </li>
      {paymentLabels.map(([state, label]) => (
        <li key={state}>
          <PaymentIcon state={state} />
          {label}
        </li>
      ))}
      <li>
        <span aria-hidden="true" className="rounded-sm bg-primary p-0.5 text-primary-foreground">
          <FlagIcon className="size-3" />
        </span>
        Date anniversaire du dernier droit saisi
      </li>
      <li>
        <span aria-hidden="true" className={cn('h-4 w-6 rounded-sm border', contractDayColor)} />
        Jour d’un contrat, sans date saisie
      </li>
    </ul>
  );
}
