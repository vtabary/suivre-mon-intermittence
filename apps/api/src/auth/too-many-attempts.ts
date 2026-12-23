import type { FastifyReply } from 'fastify';
import { HttpError } from '../http.ts';

/** Builds the error of a blocked attempt, and tells the client when to try again. */
export function tooManyAttempts(reply: FastifyReply, wait: number): HttpError {
  reply.header('retry-after', Math.ceil(wait / 1000));
  return new HttpError(429, 'too_many_attempts', 'Too many attempts');
}
