import type { Annexe, CreditedPeriodKind } from '@smi/schemas';
import { cn } from 'cn';
import type { ReactNode } from 'react';

const annexeFills: Record<Annexe, string> = {
  '10': 'border-annex10 bg-annex10 text-white',
  '8': 'border-annex8 bg-annex8 text-white',
  teaching: 'border-soft-foreground bg-soft-foreground text-background',
  general: 'border-soft-foreground bg-soft-foreground text-background',
};
/** On the background of the page, once the fill is gone. */
const annexeTexts: Record<Annexe, string> = {
  '10': 'text-annex10-text',
  '8': 'text-annex8-text',
  teaching: 'text-soft-foreground',
  general: 'text-soft-foreground',
};

/** Filled once the day is over, only outlined until then. */
const fillColors = (fill: string, text: string, done: boolean) =>
  cn('border', fill, !done && ['border-dashed bg-card', text]);

export const markColors = (annexe: Annexe, done: boolean) =>
  fillColors(annexeFills[annexe], annexeTexts[annexe], done);

export const periodColors = (kind: CreditedPeriodKind, done: boolean) =>
  kind === 'training'
    ? fillColors('border-success bg-success text-background', 'text-success', done)
    : fillColors('border-absence bg-absence text-absence-foreground', 'text-absence', done);

/** Day of a contract without any entry, in the view of the year. */
export const contractDayColor = 'bg-accent';

export const todayColor = 'bg-panel-accent font-bold text-panel-accent-foreground';

/** On a corner of a day whose contract is over without being paid. */
export const lateDotClass = 'absolute rounded-full bg-danger';

const swatchClass = 'h-3.5 w-6.5 shrink-0 rounded-sm border-2';

/** Explains the marks of the month. */
export function CalendarLegend() {
  const items: [string, ReactNode][] = [
    ['Annexe 10', <Swatch className={markColors('10', true)} />],
    ['Annexe 8', <Swatch className={markColors('8', true)} />],
    ['Enseignement ou régime général', <Swatch className={markColors('general', true)} />],
    ['Absence', <Swatch className={periodColors('sickness', true)} />],
    ['Formation', <Swatch className={periodColors('training', true)} />],
    ['En pointillés : aujourd’hui ou à venir', <Swatch className={markColors('10', false)} />],
    [
      'Trait fin : jour d’un contrat, sans date saisie',
      <span className="h-0.75 w-6.5 shrink-0 rounded-full bg-annex10" />,
    ],
    ['Reste à payer, contrat passé', <span className="size-2 shrink-0 rounded-full bg-danger" />],
    [
      'Date anniversaire du dernier droit saisi',
      <span className="size-4 shrink-0 rounded-full ring-2 ring-primary ring-inset" />,
    ],
  ];
  return (
    <ul
      aria-label="Légende"
      className="flex flex-wrap gap-x-5 gap-y-2 text-[0.8125rem] text-muted-foreground"
    >
      {items.map(([label, mark]) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden="true" className="flex">
            {mark}
          </span>
          {label}
        </li>
      ))}
    </ul>
  );
}

const Swatch = ({ className }: { className: string }) => (
  <span className={cn(swatchClass, className, 'border-2')} />
);
