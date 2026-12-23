import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttemptLimiter, networkOf } from './attempt-limiter.ts';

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

  it('forgets legitimate attempts', () => {
    const limiter = new AttemptLimiter(1, 1000);
    limiter.record('a');
    limiter.refund('a');
    expect(limiter.record('a')).toBe(0);
    limiter.reset('a');
    expect(limiter.record('a')).toBe(0);
  });
});

describe('networkOf', () => {
  it.each([
    ['192.168.1.20', '192.168.1.20'],
    ['::ffff:192.168.1.20', '192.168.1.20'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
    ['2001:db8:1:2::9', '2001:db8:1:2'],
    ['2001:0db8::1', '2001:db8:0:0'],
    ['::1', '0:0:0:0'],
    ['fe80::1%eth0', 'fe80:0:0:0'],
  ])('groups %s as %s', (address, network) => {
    expect(networkOf(address)).toBe(network);
  });
});
