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

  #removeExpired(now: number): void {
    for (const [key, { endsAt }] of this.#windows) {
      if (endsAt <= now) this.#windows.delete(key);
    }
  }
}
