import { isIPv6 } from 'node:net';
import type { FastifyReply } from 'fastify';
import { HttpError } from '../http.ts';

interface Window {
  count: number;
  endsAt: number;
}

/** Counts attempts per key over a fixed duration, in memory: a restart clears the counters. */
export class AttemptLimiter {
  readonly #limit: number;
  readonly #duration: number;
  readonly #windows = new Map<string, Window>();

  constructor(limit: number, duration: number) {
    this.#limit = limit;
    this.#duration = duration;
  }

  /** Records an attempt. Returns the time to wait in milliseconds, or 0 if it is allowed. */
  record(key: string): number {
    const now = Date.now();
    const current = this.#windows.get(key);
    if (current && current.endsAt > now) {
      if (current.count >= this.#limit) return current.endsAt - now;
      current.count += 1;
      return 0;
    }
    this.#removeExpired(now);
    this.#windows.set(key, { count: 1, endsAt: now + this.#duration });
    return 0;
  }

  /** Forgets one attempt, when it turned out to be legitimate. */
  refund(key: string): void {
    const current = this.#windows.get(key);
    if (current && current.count > 0) current.count -= 1;
  }

  reset(key: string): void {
    this.#windows.delete(key);
  }

  #removeExpired(now: number): void {
    for (const [key, { endsAt }] of this.#windows) {
      if (endsAt <= now) this.#windows.delete(key);
    }
  }
}

/** Groups the IPv6 addresses of a same network, since one device can use all of them. */
export function networkOf(address: string): string {
  if (!isIPv6(address)) return address;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped?.[1]) return mapped[1];
  const [start = '', end] = (address.split('%')[0] ?? '').split('::');
  const head = start === '' ? [] : start.split(':');
  const tail = end === undefined || end === '' ? [] : end.split(':');
  const missing = end === undefined ? 0 : 8 - head.length - tail.length;
  const groups = [...head, ...Array<string>(Math.max(missing, 0)).fill('0'), ...tail];
  return groups
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(':');
}

/** Builds the error of a blocked attempt, and tells the client when to try again. */
export function tooManyAttempts(reply: FastifyReply, wait: number): HttpError {
  reply.header('retry-after', Math.ceil(wait / 1000));
  return new HttpError(429, 'too_many_attempts', 'Too many attempts');
}
