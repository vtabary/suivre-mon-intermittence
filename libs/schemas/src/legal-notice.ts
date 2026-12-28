import { z } from 'zod';
import { emailSchema } from './auth.ts';

export const legalNoticeLineMaxLength = 200;
export const legalNoticeBlockMaxLength = 500;
export const legalNoticeTextMaxLength = 5000;

const line = z.string().trim().max(legalNoticeLineMaxLength);
/** Browsers send the line breaks of a form as two characters. */
const lines = (maxLength: number) =>
  z
    .string()
    .transform((value) => value.replace(/\r\n?/g, '\n').trim())
    .pipe(z.string().max(maxLength));

/**
 * Body of `PUT /api/admin/legal-notice`, and response of `GET /api/legal-notice`, which anyone can
 * read. Everything is optional: an empty text has not been filled in.
 */
export const legalNoticeSchema = z.object({
  /** Person or organization that offers this instance. */
  publisherName: line,
  publisherAddress: lines(legalNoticeBlockMaxLength),
  publisherEmail: z.union([z.string().trim().length(0), emailSchema]),
  publisherPhone: line,
  publicationDirector: line,
  /** Whoever runs the machine of the instance. */
  hostName: line,
  hostAddress: lines(legalNoticeBlockMaxLength),
  hostPhone: line,
  /** Who answers about the personal data. Without it, the publisher does. */
  privacyContact: lines(legalNoticeBlockMaxLength),
  additionalText: lines(legalNoticeTextMaxLength),
});
export type LegalNotice = z.infer<typeof legalNoticeSchema>;
