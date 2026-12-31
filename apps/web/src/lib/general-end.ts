import { estimateGeneralEnd, GENERAL_WAGE_SHARE } from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { formatLongDate } from '@/lib/date';
import { isGeneral } from '@/lib/entitlements';
import { plural } from '@/lib/payments';
import type { ProgressData } from '@/lib/use-progress';

export const generalEndTitle = 'Fin de droits au chômage estimée';

/**
 * Estimates the last day of rights of the general scheme, with the wages of every date entered since
 * the days left were counted. Undefined for other rights. Without the daily allowance, the wages
 * cannot be converted into days: it is the earliest day.
 */
export function generalEndOf(
  { contracts }: Pick<ProgressData, 'contracts'>,
  rights: Entitlement | undefined,
): { end: string; lines: string[] } | undefined {
  if (!rights || !isGeneral(rights)) return undefined;
  const { anniversaryDate, dailyAllowanceCents, remainingDays, remainingOn } = rights;
  const rule = `Chaque mois, ${String(GENERAL_WAGE_SHARE * 100)} % de vos salaires bruts sont déduits de l’allocation : les jours non versés repoussent la fin de droits.`;
  if (dailyAllowanceCents === null || remainingDays === null || remainingOn === null) {
    return {
      end: anniversaryDate,
      lines: [
        rule,
        'Cette date ne tient pas compte de votre travail : indiquez votre allocation journalière pour l’estimer.',
      ],
    };
  }
  const wages = contracts.flatMap(({ entries }) => entries);
  const { end, unpaidDays, missingCount } = estimateGeneralEnd(
    remainingOn,
    remainingDays,
    dailyAllowanceCents,
    wages,
  );
  return {
    end,
    lines: [
      rule,
      `Toutes vos dates saisies après le ${formatLongDate(remainingOn)} comptent, faites ou prévues, signées ou non : ${
        unpaidDays === 0
          ? 'elles ne repoussent pas la fin de droits.'
          : `${plural(unpaidDays, 'jour non versé', 'jours non versés')}. Sans travailler, ce serait le ${formatLongDate(anniversaryDate)}.`
      }`,
      ...(missingCount > 0
        ? [
            `${plural(missingCount, 'date n’a', 'dates n’ont')} pas de brut et ${missingCount > 1 ? 'comptent' : 'compte'} pour 0 € : la fin de droits est peut-être plus tardive.`,
          ]
        : []),
    ],
  };
}
