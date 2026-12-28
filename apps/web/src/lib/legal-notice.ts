import { legalNoticeSchema, type LegalNotice } from '@smi/schemas';
import { queryOptions } from '@tanstack/react-query';
import { sendAndRead } from '@/lib/api';

export const adminPath = '/administration';
export const legalNoticePath = '/mentions-legales';
export const legalNoticeFormPath = `${adminPath}/mentions-legales`;
export const legalNoticeTitle = 'Mentions légales et confidentialité';

export const legalNoticeQuery = queryOptions({
  queryKey: ['legal-notice'],
  queryFn: ({ signal }) => sendAndRead(legalNoticeSchema, '/api/legal-notice', { signal }),
});

export const updateLegalNotice = (body: LegalNotice) =>
  sendAndRead(legalNoticeSchema, '/api/admin/legal-notice', { method: 'PUT', body });

/** Names what visitors will not find on the page. */
export function missingInformation(notice: LegalNotice): string[] {
  const expected: [value: string, name: string][] = [
    [notice.publisherName, 'nom de l’éditeur'],
    [notice.publisherAddress, 'adresse de l’éditeur'],
    [notice.publisherEmail, 'e-mail de l’éditeur'],
    [notice.publisherPhone, 'téléphone de l’éditeur'],
    [notice.publicationDirector, 'responsable de la publication'],
    [notice.hostName, 'nom de l’hébergeur'],
    [notice.hostAddress, 'adresse de l’hébergeur'],
    [notice.hostPhone, 'téléphone de l’hébergeur'],
    // The page gives the address of the publisher instead.
    [notice.privacyContact || notice.publisherEmail, 'contact pour les données personnelles'],
  ];
  return expected.filter(([value]) => value === '').map(([, name]) => name);
}
