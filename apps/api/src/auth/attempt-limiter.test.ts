import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttemptLimiter } from './attempt-limiter.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('AttemptLimiter', () => {
  it('blocks a key after its last attempt, until the end of the window', () => {
    const limiter = new AttemptLimiter(2, 1000);
    expect([limiter.record('a'), limiter.record('a')]).toEqual([0, 0]);
    vi.advanceTimersByTime(400);
    expect(limiter.record('a')).toBe(600);
    expect(limiter.record('b')).toBe(0);
    vi.advanceTimersByTime(600);
    expect(limiter.record('a')).toBe(0);
  });
});
