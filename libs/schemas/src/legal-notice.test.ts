import { describe, expect, it } from 'vitest';
import { legalNoticeLineMaxLength, legalNoticeSchema } from './legal-notice.ts';

const empty = {
  publisherName: '',
  publisherAddress: '',
  publisherEmail: '',
  publisherPhone: '',
  publicationDirector: '',
  hostName: '',
  hostAddress: '',
  hostPhone: '',
  privacyContact: '',
  additionalText: '',
};

describe('legal notice', () => {
  it('can be empty', () => {
    expect(legalNoticeSchema.parse(empty)).toEqual(empty);
    expect(legalNoticeSchema.parse({ ...empty, publisherEmail: '  ' })).toEqual(empty);
  });

  it('cleans the texts, and keeps their lines', () => {
    const typed = {
      ...empty,
      publisherName: ' Asso ',
      publisherAddress: '1 rue A\r\n75001 Paris ',
    };
    expect(legalNoticeSchema.parse(typed)).toMatchObject({
      publisherName: 'Asso',
      publisherAddress: '1 rue A\n75001 Paris',
    });
  });

  it.each([
    { publisherEmail: 'not an address' },
    { hostName: 'a'.repeat(legalNoticeLineMaxLength + 1) },
    { hostName: undefined },
  ])('refuses %o', (change) => {
    expect(legalNoticeSchema.safeParse({ ...empty, ...change }).success).toBe(false);
  });
});
