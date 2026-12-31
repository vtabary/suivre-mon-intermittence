import { anniversaryOf, generalRightsEnd } from '@smi/rules';
import {
  contractDateMax,
  entitlementRequestSchema,
  paidLeaveWaitingMaxDays,
  remainingMaxDays,
  salaryWaitingMaxDays,
  type Entitlement,
} from '@smi/schemas';
import { formatDecimal, parseDecimal } from '@/lib/number';

/** Rights as they are typed. */
export interface EntitlementDraft {
  /** Empty until it is chosen. */
  annexe: string;
  contractEndDate: string;
  /** Unused in the general scheme, where it is deduced from the days left. */
  anniversaryDate: string;
  allowance: string;
  paidLeave: string;
  salary: string;
  remaining: string;
  /** Day at the end of which these days are left. */
  remainingOn: string;
}

export const emptyDraft: EntitlementDraft = {
  annexe: '',
  contractEndDate: '',
  anniversaryDate: '',
  allowance: '',
  paidLeave: '',
  salary: '',
  remaining: '',
  remainingOn: '',
};

export const toDraft = (entitlement: Entitlement): EntitlementDraft => {
  const { dailyAllowanceCents, paidLeaveWaitingDays, salaryWaitingDays, remainingDays } =
    entitlement;
  return {
    annexe: entitlement.annexe,
    contractEndDate: entitlement.contractEndDate,
    anniversaryDate: entitlement.anniversaryDate,
    allowance: dailyAllowanceCents === null ? '' : formatDecimal(dailyAllowanceCents / 100),
    paidLeave: paidLeaveWaitingDays?.toString() ?? '',
    salary: salaryWaitingDays?.toString() ?? '',
    remaining: remainingDays?.toString() ?? '',
    remainingOn: entitlement.remainingOn ?? '',
  };
};

/** Reads an optional number. What is not one is refused afterwards. */
const readNumber = (text: string) => (text.trim() === '' ? null : parseDecimal(text));

/** Earliest end of rights of the general scheme. Undefined until what it depends on is typed. */
export function readGeneralEnd({ remaining, remainingOn }: EntitlementDraft): string | undefined {
  const days = readNumber(remaining);
  const isValid = days !== null && Number.isInteger(days) && days >= 0 && days <= remainingMaxDays;
  return isValid && remainingOn !== '' ? generalRightsEnd(remainingOn, days) : undefined;
}

/** Reads what was typed, without the fields that the kind of rights hides. */
export function readDraft(draft: EntitlementDraft) {
  const {
    annexe,
    contractEndDate,
    anniversaryDate,
    allowance,
    paidLeave,
    salary,
    remaining,
    remainingOn,
  } = draft;
  const euros = readNumber(allowance);
  const isGeneral = annexe === 'general';
  return entitlementRequestSchema.safeParse({
    annexe,
    contractEndDate,
    // Without an end, what it depends on is refused: the message is about that.
    anniversaryDate: isGeneral ? (readGeneralEnd(draft) ?? contractDateMax) : anniversaryDate,
    dailyAllowanceCents: euros === null ? null : Math.round(euros * 100),
    paidLeaveWaitingDays: isGeneral ? null : readNumber(paidLeave),
    salaryWaitingDays: isGeneral ? null : readNumber(salary),
    remainingDays: isGeneral ? readNumber(remaining) : null,
    remainingOn: isGeneral ? remainingOn : null,
  });
}

export const problems: Partial<Record<PropertyKey, string>> = {
  dailyAllowanceCents: 'L’allocation journalière n’est pas valable. Écrivez par exemple 52,43.',
  anniversaryDate: 'La fin du droit doit suivre la fin de contrat.',
  paidLeaveWaitingDays: `La franchise congés payés est un nombre entier de jours, ${String(paidLeaveWaitingMaxDays)} au plus.`,
  salaryWaitingDays: `La franchise salaires est un nombre entier de jours, ${String(salaryWaitingMaxDays)} au plus.`,
  remainingOn: 'La date des jours restants est obligatoire et doit suivre la fin de contrat.',
  remainingDays: `Les jours restants sont un nombre entier, ${String(remainingMaxDays)} au plus.`,
};

export const usualAnniversary = (contractEndDate: string) =>
  contractEndDate === '' ? '' : anniversaryOf(contractEndDate);
