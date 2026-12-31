import { CATCH_UP_OPENINGS, countOpenings } from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { AddressedItem, AddressedList } from '@/components/addressed-list';
import { formatPeriod } from '@/lib/date';
import {
  entitlementsPath,
  isGeneral,
  nameEntitlement,
  shortRightsLabels,
} from '@/lib/entitlements';
import { formatCents } from '@/lib/number';
import { plural } from '@/lib/payments';

interface EntitlementListProps {
  /** All of them, the latest first. */
  entitlements: Entitlement[];
  /** Shown above the list, which leaves them out. */
  current: Entitlement | undefined;
}

export function EntitlementList({ entitlements, current }: EntitlementListProps) {
  return (
    <AddressedList
      id="previous-rights"
      title="Droits précédents"
      addLabel="Ajouter un droit"
      addPath={`${entitlementsPath}/nouveau`}
      emptyText="Aucun droit précédent."
      notes={<p>{describeSeniority(entitlements.filter((one) => !isGeneral(one)))}</p>}
    >
      {entitlements
        .filter((entitlement) => entitlement !== current)
        .map((entitlement) => (
          <AddressedItem
            key={entitlement.id}
            title={formatPeriod(entitlement.contractEndDate, entitlement.anniversaryDate)}
            detail={describe(entitlement)}
            to={`${entitlementsPath}/${entitlement.id}`}
            name={nameEntitlement(entitlement)}
          />
        ))}
    </AddressedList>
  );
}

const describe = ({ annexe, dailyAllowanceCents }: Entitlement) =>
  dailyAllowanceCents === null
    ? shortRightsLabels[annexe]
    : `${shortRightsLabels[annexe]}, ${formatCents(dailyAllowanceCents)} brut par jour`;

/**
 * Tells how far the seniority required by the catch-up clause is, and so what is worth entering.
 * Only the rights of annexes 8 and 10 count.
 */
function describeSeniority(entitlements: Entitlement[]): string {
  const [latest] = entitlements;
  const required = String(CATCH_UP_OPENINGS);
  if (!latest) {
    return `Les droits d’annexe 8 ou 10 des dix dernières années sont utiles aussi : ${required} ouvertures donnent l’ancienneté exigée par la clause de rattrapage.`;
  }
  const count = countOpenings(
    entitlements.map(({ contractEndDate }) => contractEndDate),
    latest.contractEndDate,
  );
  return count < CATCH_UP_OPENINGS
    ? `${plural(count, 'droit ouvert', 'droits ouverts')} en dix ans, sur les ${required} qui donnent l’ancienneté exigée par la clause de rattrapage.`
    : `${String(count)} droits ouverts en dix ans : vous avez l’ancienneté exigée par la clause de rattrapage.`;
}
