import {
  entitlementSchema,
  entitlementsSchema,
  type Entitlement,
  type EntitlementRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';
import { addMonths, monthOf } from '@/lib/calendar';
import { annexeLabels, contractsPath, shortAnnexeLabels } from '@/lib/contracts';
import { formatPeriod } from '@/lib/date';

export const entitlementsPath = `${contractsPath}/droits`;

export const entitlementsQuery = queryOptions({
  queryKey: ['entitlements'],
  queryFn: ({ signal }) => sendAndRead(entitlementsSchema, '/api/entitlements', { signal }),
});

const pathOf = (id: string) => `/api/entitlements/${encodeURIComponent(id)}`;

export const createEntitlement = (body: EntitlementRequest) =>
  sendAndRead(entitlementSchema, '/api/entitlements', { method: 'POST', body });

export const updateEntitlement = (id: string, body: EntitlementRequest) =>
  sendAndRead(entitlementSchema, pathOf(id), { method: 'PUT', body });

export const deleteEntitlement = (id: string) => send(pathOf(id), { method: 'DELETE' });

const generalLabel = 'Chômage (régime général)';
/** Kinds of rights. */
export const rightsLabels: Record<Entitlement['annexe'], string> = {
  '10': annexeLabels[10],
  '8': annexeLabels[8],
  general: generalLabel,
};
/** Where there is less room. */
export const shortRightsLabels: typeof rightsLabels = {
  '10': shortAnnexeLabels[10],
  '8': shortAnnexeLabels[8],
  general: generalLabel,
};

/** Tells whether the rights belong to the general scheme, and not to annexe 8 or 10. */
export const isGeneral = ({ annexe }: Entitlement) => annexe === 'general';

/** Anniversary that the latest rights set. Those of the general scheme have none. */
export const anniversaryOfRights = (latest: Entitlement | undefined): string | undefined =>
  latest && !isGeneral(latest) ? latest.anniversaryDate : undefined;

/** Tells rights apart from the others. */
export const nameEntitlement = ({ annexe, contractEndDate }: Entitlement) =>
  `${rightsLabels[annexe]}, fin de contrat le ${formatPeriod(contractEndDate, contractEndDate)}`;

/**
 * Tells whether the days left of rights of the general scheme must be updated: they were counted
 * more than a month ago, or the rights may already be over.
 */
export function isOutdated(rights: Entitlement, today: string): boolean {
  const { remainingOn, anniversaryDate } = rights;
  if (!isGeneral(rights) || remainingOn === null) return false;
  const month = addMonths(monthOf(remainingOn), 1) ?? '';
  // A day that the next month does not have is after its last one: 31 January, then 1 March.
  return today > `${month}-${remainingOn.slice(8)}` || anniversaryDate < today;
}

/**
 * Rights that still run, from a list that starts with the latest: they replace all the others.
 * Nothing sets the end of those of the general scheme, which work postpones.
 */
export function currentEntitlement(
  [latest]: Entitlement[],
  today: string,
): Entitlement | undefined {
  return latest && (isGeneral(latest) || latest.anniversaryDate >= today) ? latest : undefined;
}
