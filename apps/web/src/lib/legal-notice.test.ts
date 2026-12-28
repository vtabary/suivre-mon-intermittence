import { describe, expect, it } from 'vitest';
import { missingInformation } from './legal-notice';

const complete = {
  publisherName: 'Asso',
  publisherAddress: '1 rue A',
  publisherEmail: 'asso@example.org',
  publisherPhone: '01',
  publicationDirector: 'Camille',
  hostName: 'Host',
  hostAddress: '2 rue B',
  hostPhone: '02',
  privacyContact: '',
  additionalText: '',
};

describe('missing information', () => {
  it('accepts the e-mail of the publisher as a contact for the personal data', () => {
    expect(missingInformation(complete)).toEqual([]);
    expect(missingInformation({ ...complete, publisherEmail: '' })).toEqual([
      'e-mail de l’éditeur',
      'contact pour les données personnelles',
    ]);
    expect(
      missingInformation({ ...complete, publisherEmail: '', privacyContact: 'Dominique' }),
    ).toEqual(['e-mail de l’éditeur']);
  });
});
