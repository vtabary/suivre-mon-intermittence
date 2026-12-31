import { findOption, type Option } from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { describeMissing, toPaid } from '@/lib/allowance';
import { formatCents } from '@/lib/number';
import { formatDate, formatHours } from '@/lib/progress';
import type { ProgressData } from '@/lib/use-progress';

type OptionData = Pick<ProgressData, 'career' | 'contracts' | 'profile' | 'today'>;

/** Looks for the day on which rights of the general scheme can be given up for annexe 8 or 10. */
export const optionOf = (
  { career, contracts, profile, today }: OptionData,
  { dailyAllowanceCents, remainingDays, remainingOn }: Entitlement,
): Option | null =>
  findOption(today, career, toPaid(contracts), profile, {
    dailyCents: dailyAllowanceCents,
    remainingDays,
    remainingOn,
  });

/** Tells when the option can be asked for, and what decides it. The rules are explained apart. */
export function describeOption(
  option: Option | null,
  { progress, today }: Pick<ProgressData, 'progress' | 'today'>,
): { title: string; lines: string[] } {
  if (!option) {
    const { missingHours } = progress;
    return {
      title:
        missingHours > 0
          ? `Droit d’option : il manque encore ${formatHours(missingHours)}`
          : 'Droit d’option : pas encore possible',
      lines: [],
    };
  }
  const { date, isOver, isLow, isMet, amounts, estimate } = option;
  const day = date === today ? 'dès aujourd’hui' : `à partir du ${formatDate(date)}`;
  if (isOver) {
    return {
      title: 'Pas besoin du droit d’option',
      lines: [
        `Votre droit au chômage devrait être épuisé quand vous pourrez demander un droit d’annexe 8 ou 10, ${day}.`,
      ],
    };
  }
  if (isMet === null) {
    return {
      title: `Droit d’option : heures atteintes ${day}, montant à vérifier`,
      lines: ['Indiquez votre allocation journalière pour vérifier le montant.'],
    };
  }
  const title = isMet
    ? `Droit d’option possible ${day}`
    : 'Droit d’option : montant insuffisant pour l’instant';
  // A low allowance makes the amounts useless.
  if (isLow || !amounts) return { title, lines: [] };
  const missing = describeMissing(estimate.salary);
  return {
    title,
    lines: [
      `Nouveau droit estimé à ${formatCents(amounts.newCents)}, pour ${formatCents(amounts.requiredCents)} exigés.`,
      ...(missing === undefined ? [] : [missing]),
    ],
  };
}
