import type { Progress } from '@smi/rules';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { formatDate, formatHours, progressTitle } from '@/lib/progress';
import { drawProgress, wrapText } from './progress-image';

it('splits a text between its words, even when one is too long', () => {
  const wrap = (text: string) => wrapText(text, 8, (part) => part.length);
  expect(wrap('36 h sur 507 h')).toEqual(['36 h sur', '507 h']);
  expect(wrap('a anniversaire b')).toEqual(['a', 'anniversaire', 'b']);
  expect(wrap('court')).toEqual(['court']);
});

describe('drawProgress', () => {
  const progress = {
    requiredHours: 507,
    doneHours: 200,
    plannedHours: 100,
    pendingHours: 0,
    missingHours: 207,
  } as Progress;
  const image = { progress, elapsed: undefined, anniversary: undefined, today: '2026-12-31' };
  const png = new Blob(['image'], { type: 'image/png' });

  /** Texts and boxes drawn, as jsdom has no canvas. */
  let texts: string[];
  let boxes: { x: number; width: number; height: number }[];
  let canvas: HTMLCanvasElement;
  let getContext: MockInstance<HTMLCanvasElement['getContext']>;
  let toBlob: MockInstance<HTMLCanvasElement['toBlob']>;

  beforeEach(() => {
    texts = [];
    boxes = [];
    const drawing = {
      measureText: (text: string) => ({ width: text.length * 9 }),
      fillText: (text: string) => texts.push(text),
      roundRect: (x: number, _y: number, width: number, height: number) =>
        boxes.push({ x, width, height }),
    };
    const ignored = ['scale', 'beginPath', 'fill', 'stroke', 'setLineDash', 'save', 'restore'];
    ignored.push('clip', 'moveTo', 'lineTo', 'fillRect');
    const context = {
      ...Object.fromEntries(ignored.map((name) => [name, () => undefined])),
      ...drawing,
    };
    canvas = document.createElement('canvas');
    getContext = vi.spyOn(canvas, 'getContext').mockReturnValue(context as unknown as null);
    toBlob = vi.spyOn(canvas, 'toBlob').mockImplementation((done) => {
      done(png);
    });
    vi.spyOn(document, 'createElement').mockReturnValue(canvas);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Widths of the parts of the bar, after its background. */
  const bar = () => boxes.filter(({ height }) => height === 24 || height === 23).slice(1);

  it('draws the figures and the date, in a sharp image', async () => {
    expect(await drawProgress(image)).toBe(png);
    expect(canvas.width).toBe(1600);
    expect(texts).toEqual(
      expect.arrayContaining([
        progressTitle,
        `Situation au ${formatDate(image.today)}`,
        'Faites',
        'Prévues',
      ]),
    );
    for (const hours of [200, 100, 207]) expect(texts).toContain(formatHours(hours));
    expect(bar()).toHaveLength(2);
    // The done part comes first, in proportion of the required hours.
    expect(bar()[0]?.width).toBeCloseTo((720 * 200) / 507);
  });

  it('only shows the hours that wait for a signature when there are some', async () => {
    await drawProgress(image);
    expect(texts).not.toContain('En attente de signature');
    texts = [];
    boxes = [];
    await drawProgress({
      ...image,
      progress: { ...progress, pendingHours: 50, missingHours: 157 },
    });
    expect(texts).toContain('En attente de signature');
    expect(bar()).toHaveLength(3);
  });

  it('marks how far the current rights are, and makes room to explain it', async () => {
    await drawProgress(image);
    const height = canvas.height;
    boxes = [];
    await drawProgress({
      ...image,
      elapsed: { days: 73, totalDays: 365, share: 20 },
      anniversary: '2027-10-19',
    });
    expect(boxes).toContainEqual({ x: 40 + 720 * 0.2 - 2, width: 4, height: 32 });
    expect(texts).toContain(
      `Situation au ${formatDate(image.today)} · Date anniversaire : ${formatDate('2027-10-19')}`,
    );
    expect(texts.some((text) => text.startsWith('Trait blanc : 20 %'))).toBe(true);
    expect(canvas.height).toBeGreaterThan(height);
  });

  it('reports a browser that cannot draw or save', async () => {
    toBlob.mockImplementation((done) => {
      done(null);
    });
    await expect(drawProgress(image)).rejects.toThrow('cannot save');
    getContext.mockReturnValue(null);
    await expect(drawProgress(image)).rejects.toThrow('cannot draw');
  });
});
