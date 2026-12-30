import {
  entitlementSchema,
  entitlementsSchema,
  type Entitlement,
  type EntitlementRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';
import { annexeLabels, contractsPath } from '@/lib/contracts';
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

/** Tells rights apart from the others. */
export const nameEntitlement = ({ annexe, contractEndDate }: Entitlement) =>
  `${annexeLabels[annexe]}, fin de contrat le ${formatPeriod(contractEndDate, contractEndDate)}`;

/** Rights that still run, from a list that starts with the latest: they replace all the others. */
export function currentEntitlement(
  [latest]: Entitlement[],
  today: string,
): Entitlement | undefined {
  return latest && latest.anniversaryDate >= today ? latest : undefined;
}
