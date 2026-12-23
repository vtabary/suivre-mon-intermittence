import type { ErrorCode } from '@smi/schemas';
import type { z } from 'zod';

/** Error sent to the client: Fastify adds the status and the code to the response. */
export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;

  constructor(statusCode: number, code: ErrorCode, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const invalidInvitation = () =>
  new HttpError(404, 'invalid_invitation', 'The invitation is unknown, used, revoked or expired');

export const emailUnavailable = () =>
  new HttpError(409, 'email_unavailable', 'No mail server is configured');

/** Validates a request body. The error does not repeat the values, which can be secret. */
export function parseBody<Schema extends z.ZodType>(
  schema: Schema,
  body: unknown,
): z.output<Schema> {
  const result = schema.safeParse(body);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new HttpError(400, 'invalid_request', `Invalid request: ${fields.join(', ') || 'body'}`);
  }
  return result.data;
}
