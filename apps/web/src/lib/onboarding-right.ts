import { addDays, REFERENCE_PERIOD_DAYS } from '@smi/rules';
import type { Entitlement, OnboardingSituation, OnboardingTrade } from '@smi/schemas';
import {
  emptyDraft,
  problems,
  readDraft,
  toDraft,
  usualAnniversary,
  type EntitlementDraft,
} from '@/lib/entitlement-draft';
import { isGeneral } from '@/lib/entitlements';

/** Starts from the rights that were already entered, unless they are of the other kind. */
export function startDraft(
  latest: Entitlement | undefined,
  situation: OnboardingSituation | null,
  trade: OnboardingTrade | null,
): EntitlementDraft {
  const isAskedGeneral = situation === 'general';
  if (latest && isGeneral(latest) === isAskedGeneral) return toDraft(latest);
  const contractEndDate = latest?.contractEndDate ?? '';
  return {
    ...emptyDraft,
    contractEndDate,
    annexe: isAskedGeneral ? 'general' : trade === null || trade === 'both' ? '' : trade,
    anniversaryDate: isAskedGeneral ? '' : usualAnniversary(contractEndDate),
  };
}

/** Explains rights that do not match the situation that was chosen. */
export function describeMismatch(
  { annexe, contractEndDate, anniversaryDate }: EntitlementDraft,
  situation: OnboardingSituation | null,
  today: string,
): string | undefined {
  if (annexe === 'general' || contractEndDate === '' || anniversaryDate <= contractEndDate) {
    return undefined;
  }
  const isOver = anniversaryDate < today;
  if (situation === 'current' && isOver) {
    return 'La date anniversaire est passée. Si votre droit est terminé, choisissez « Mon dernier droit est terminé » à l’étape 1.';
  }
  if (situation === 'ended' && !isOver) {
    return 'La date anniversaire n’est pas encore passée : votre droit est en cours. Choisissez « J’ai un droit d’intermittent en cours » à l’étape 1.';
  }
  return undefined;
}

/** Explains the first problem of the rights. */
export function describeRightProblem(draft: EntitlementDraft): string | undefined {
  if (draft.annexe === '') return 'Choisissez l’annexe de ce droit.';
  const field = readDraft(draft).error?.issues[0]?.path[0];
  if (field === undefined) return undefined;
  return problems[field] ?? 'Certaines informations sont incorrectes.';
}

/** Rights that are being typed, once they can be counted. Their dates do not depend on the annexe. */
export function toTypedRight(draft: EntitlementDraft): Entitlement | undefined {
  const { data } = readDraft({ ...draft, annexe: draft.annexe || '10' });
  return data && { ...data, id: 'draft' };
}

/**
 * First day whose contracts are asked for: the day after the rights were opened, as older hours are
 * used. Without current rights of annexe 8 or 10, not further than the reference period.
 */
export function countedFrom(
  rights: Pick<Entitlement, 'annexe' | 'contractEndDate' | 'anniversaryDate'> | undefined,
  today: string,
): string {
  const yearAgo = addDays(today, 1 - REFERENCE_PERIOD_DAYS);
  if (!rights) return yearAgo;
  const afterRights = addDays(rights.contractEndDate, 1);
  const isCurrent = rights.annexe !== 'general' && rights.anniversaryDate >= today;
  return isCurrent || afterRights > yearAgo ? afterRights : yearAgo;
}
