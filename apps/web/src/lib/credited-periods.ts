import { REQUIRED_HOURS, trainingCap } from '@smi/rules';
import {
  creditedPeriodSchema,
  creditedPeriodsSchema,
  type CreditedPeriodKind,
  type CreditedPeriodRequest,
} from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { send, sendAndRead } from '@/lib/api';
import { entitlementsPath } from '@/lib/entitlements';

export const creditedPeriodsPath = `${entitlementsPath}/absences`;

export const periodKindLabels: Record<CreditedPeriodKind, string> = {
  sickness: 'Maladie, entre deux contrats',
  contractSickness: 'Maladie, pendant un contrat',
  maternity: 'Maternité',
  adoption: 'Adoption',
  workAccident: 'Accident du travail',
  longTermIllness: 'Affection de longue durée (ALD)',
  training: 'Formation',
};

/** Tells how each kind counts, and on which conditions. */
export const periodKindHints: Record<CreditedPeriodKind, string> = {
  sickness:
    'Indemnisée par la sécurité sociale, congé paternité compris. Elle n’ajoute pas d’heures : elle allonge d’autant les 365 jours de recherche.',
  contractSickness:
    'Seulement les jours où l’arrêt suspend un contrat d’annexe 8 ou 10. Compte pour 5 h par jour.',
  maternity: 'Congé indemnisé par la sécurité sociale ou par Audiens. Compte pour 5 h par jour.',
  adoption: 'Congé indemnisé par la sécurité sociale. Compte pour 5 h par jour.',
  workAccident:
    'Arrêt indemnisé par la sécurité sociale, y compris après la fin du contrat. Compte pour 5 h par jour.',
  longTermIllness:
    'Arrêt indemnisé par la sécurité sociale. Compte pour 5 h par jour, à condition d’avoir déjà ouvert un droit en annexe 8 ou 10, saisi dans la page « Droits et absences ». Sinon, elle est traitée comme une maladie entre deux contrats.',
  training: `Sauf si elle est rémunérée par l’assurance chômage. Compte au plus pour les deux tiers des heures exigées, soit ${String(trainingCap(REQUIRED_HOURS))} h sur ${String(REQUIRED_HOURS)}, heures d’enseignement comprises.`,
};

export const creditedPeriodsQuery = queryOptions({
  queryKey: ['credited-periods'],
  queryFn: ({ signal }) => sendAndRead(creditedPeriodsSchema, '/api/credited-periods', { signal }),
});

const pathOf = (id: string) => `/api/credited-periods/${encodeURIComponent(id)}`;

export const createCreditedPeriod = (body: CreditedPeriodRequest) =>
  sendAndRead(creditedPeriodSchema, '/api/credited-periods', { method: 'POST', body });

export const updateCreditedPeriod = (id: string, body: CreditedPeriodRequest) =>
  sendAndRead(creditedPeriodSchema, pathOf(id), { method: 'PUT', body });

export const deleteCreditedPeriod = (id: string) => send(pathOf(id), { method: 'DELETE' });
