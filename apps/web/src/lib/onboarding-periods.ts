import {
  creditedPeriodRequestSchema,
  type CreditedPeriod,
  type CreditedPeriodKind,
} from '@smi/schemas';
import { formatDecimal, parseDecimal } from '@/lib/number';

/** Absences that the assistant asks about, each on its own card. */
export type PeriodCard = 'sickness' | 'parental' | 'workAccident' | 'training';
export const periodCards: PeriodCard[] = ['sickness', 'parental', 'workAccident', 'training'];

/** Nature of a parental leave. The one of a father counts like a sickness. */
export const parentalKinds = [
  ['maternity', 'Maternité'],
  ['paternity', 'Paternité'],
  ['adoption', 'Adoption'],
] as const;

export interface PeriodDraft {
  isOn: boolean;
  /** Saved period. Undefined until then. */
  id?: string | undefined;
  /** Only for a parental leave: empty until it is chosen. */
  parentalKind: string;
  startDate: string;
  endDate: string;
  hours: string;
}
export type PeriodDrafts = Record<PeriodCard, PeriodDraft>;

const emptyPeriod: PeriodDraft = {
  isOn: false,
  parentalKind: '',
  startDate: '',
  endDate: '',
  hours: '',
};

/** Fills the cards with the periods that were already entered. */
export function readPeriods(periods: CreditedPeriod[]): PeriodDrafts {
  const read = (...kinds: CreditedPeriodKind[]): PeriodDraft => {
    const found = periods.find(({ kind }) => kinds.includes(kind));
    if (!found) return emptyPeriod;
    const { id, kind, startDate, endDate, hours } = found;
    return {
      isOn: true,
      id,
      parentalKind: kind,
      startDate,
      endDate,
      hours: hours === null ? '' : formatDecimal(hours),
    };
  };
  return {
    sickness: read('sickness'),
    parental: read('maternity', 'adoption'),
    workAccident: read('workAccident'),
    training: read('training'),
  };
}

/** Kind under which a card is saved. Undefined until the nature of a parental leave is chosen. */
export function kindOf(
  card: PeriodCard,
  { parentalKind }: PeriodDraft,
): CreditedPeriodKind | undefined {
  if (card !== 'parental') return card;
  if (parentalKind === 'paternity') return 'sickness';
  return parentalKind === 'maternity' || parentalKind === 'adoption' ? parentalKind : undefined;
}

/** Reads a card, or explains what is wrong. */
export function readCard(card: PeriodCard, draft: PeriodDraft) {
  const kind = kindOf(card, draft);
  if (!kind) return { request: undefined, problem: 'Choisissez la nature du congé.' };
  const { data, error } = creditedPeriodRequestSchema.safeParse({
    kind,
    startDate: draft.startDate,
    endDate: draft.endDate,
    hours: card === 'training' ? parseDecimal(draft.hours) : null,
  });
  if (data) return { request: data, problem: undefined };
  const field = error.issues[0]?.path[0];
  return {
    request: undefined,
    problem:
      field === 'hours'
        ? 'Le nombre d’heures n’est pas valable. Écrivez par exemple 32,5, sans dépasser 24 heures par jour.'
        : field === 'endDate' && draft.endDate !== ''
          ? 'La fin de la période doit suivre son début.'
          : 'Indiquez le premier et le dernier jour de la période.',
  };
}
