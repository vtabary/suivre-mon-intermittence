import { afterEach, expect, it, vi } from 'vitest';
import { downloadText } from '@/lib/download';

afterEach(() => {
  vi.useRealTimers();
});

it('saves a text under its name, and frees its address later', async () => {
  vi.useFakeTimers();
  const create = vi.fn<(blob: Blob) => string>(() => 'blob:address');
  const revoke = vi.fn();
  // jsdom does not have them.
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
  const saved: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download, this.href);
  });

  downloadText('dates.csv', 'text/csv', 'date;heures');
  expect(saved).toEqual(['dates.csv', 'blob:address']);
  const blob = create.mock.calls[0]?.[0];
  expect(blob?.type).toBe('text/csv');
  expect(await blob?.text()).toBe('date;heures');

  // Some browsers read the file after the click.
  expect(revoke).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(revoke).toHaveBeenCalledWith('blob:address');
});
