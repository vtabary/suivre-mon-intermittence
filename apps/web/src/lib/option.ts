import {
  findOption,
  OPTION_GAIN,
  OPTION_LOW_ALLOWANCE_CENTS,
  OPTION_RIGHTS_DAYS,
  type Option,
} from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { describeMissing, toPaid } from '@/lib/allowance';
import { formatCents, formatDecimal } from '@/lib/number';
import { plural } from '@/lib/payments';
import { formatDate, formatHours } from '@/lib/progress';
import type { ProgressData } from '@/lib/use-progress';

type OptionData = Pick<ProgressData, 'career' | 'contracts' | 'profile' | 'today'>;

/** Looks for the day on which rights of the general scheme can be given up for annexe 8 or 10. */
export const optionOf = (
  { career, contracts, profile, today }: OptionData,
  { dailyAllowanceCents, remainingDays }: Entitlement,
): Option | null =>
  findOption(today, career, toPaid(contracts), profile, {
    dailyCents: dailyAllowanceCents,
    remainingDays,
  });

/** Tells when the option can be asked for, and why. */
export function describeOption(
  option: Option | null,
  { progress, today }: Pick<ProgressData, 'progress' | 'today'>,
): { title: string; lines: string[] } {
  if (!option) {
    const { missingHours, requiredHours } = progress;
    return {
      title:
        missingHours > 0
          ? `Droit d’option : il manque encore ${formatHours(missingHours)}`
          : 'Droit d’option : pas encore possible',
      lines: [
        `Il faut ${formatHours(requiredHours)} en annexes 8 et 10. Ajoutez vos contrats prévus pour connaître la date à laquelle elles seront atteintes.`,
      ],
    };
  }
  const { date, search, isOver, isLow, isMet, estimate } = option;
  const isNow = date === today;
  const day = isNow ? 'dès aujourd’hui' : `à partir du ${formatDate(date)}`;
  const hours = `${formatHours(search.count.hours)} sur ${formatHours(search.requiredHours)} exigées, à la fin de contrat du ${formatDate(search.contractEnd)}.`;
  if (isOver) {
    return {
      title: 'Pas besoin du droit d’option',
      lines: [
        hours,
        `Il ne vous reste aucun jour au régime général : vous pourrez demander un droit d’annexe 8 ou 10 ${day}, sans renoncer à rien.`,
      ],
    };
  }
  const missing = describeMissing(estimate.salary);
  const amountLines = [
    describeAmounts(option),
    // A low allowance makes the amounts useless.
    !isLow && missing,
  ].filter((line) => typeof line === 'string');
  if (isMet === false) {
    return {
      title: 'Droit d’option : montant insuffisant pour l’instant',
      lines: [hours, ...amountLines],
    };
  }
  return {
    title:
      isMet === null
        ? `Droit d’option : heures atteintes ${day}, montant à vérifier`
        : `Droit d’option possible ${day}`,
    lines: [hours, ...amountLines],
  };
}

function describeAmounts({ isLow, amounts, estimate }: Option): string {
  const low = formatCents(OPTION_LOW_ALLOWANCE_CENTS);
  if (isLow) {
    return `Votre allocation ne dépasse pas ${low} brut par jour : les montants ne sont pas comparés.`;
  }
  if (!amounts) {
    return `Indiquez votre allocation journalière pour vérifier l’autre condition : une allocation de ${low} au plus, ou un nouveau droit supérieur d’au moins ${gain} à ce qu’il vous reste.`;
  }
  const { days, newCents, remainingCents, requiredCents } = amounts;
  return `Nouveau droit estimé en annexe ${String(estimate.annexe)} : ${plural(days, 'jour', 'jours')} (${String(OPTION_RIGHTS_DAYS)} moins l’attente et les franchises) × ${formatCents(estimate.daily.cents)} = ${formatCents(newCents)}. Il doit valoir au moins ${formatCents(requiredCents)}, soit ${gain} de plus que les ${formatCents(remainingCents)} qu’il vous reste à toucher.`;
}

const gain = `${formatDecimal(Math.round((OPTION_GAIN - 1) * 100))} %`;
