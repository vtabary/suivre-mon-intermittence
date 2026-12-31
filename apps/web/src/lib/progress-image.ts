import type { Progress } from '@smi/rules';
import { generalEndTitle } from '@/lib/general-end';
import { statusLabels } from '@/lib/contracts';
import {
  describeElapsed,
  describeProgress,
  formatDate,
  formatHours,
  meterShares,
  progressDisclaimer,
  progressTitle,
  type ElapsedPeriod,
} from '@/lib/progress';

const width = 800;
const margin = 40;
const innerWidth = width - 2 * margin;
/** Keeps the text sharp on dense screens. */
const scale = 2;

interface ProgressImage {
  progress: Progress;
  /** Without it, the bar has no marker. */
  elapsed: ElapsedPeriod | undefined;
  /** Of the current rights. Missing without any, or once it is over. */
  anniversary: string | undefined;
  /** Estimated end of rights of the general scheme. */
  generalEnd?: string | undefined;
  today: string;
}

/** Splits a text into lines that fit the image. */
export function wrapText(text: string, maxWidth: number, measure: (text: string) => number) {
  const lines: string[] = [];
  let line = '';
  // The non-breaking spaces of the figures are kept.
  for (const word of text.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`;
    if (line !== '' && measure(longer) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  return [...lines, line];
}

/** Draws the progress as a PNG, in the colors of the current theme. Nothing leaves the device. */
export async function drawProgress({
  progress,
  elapsed,
  anniversary,
  generalEnd,
  today,
}: ProgressImage): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The browser cannot draw.');
  const root = getComputedStyle(document.documentElement);
  const color = (name: string) => root.getPropertyValue(`--${name}`).trim();
  const { fontFamily } = getComputedStyle(document.body);
  const setFont = (size: number, weight = 400) => {
    context.font = `${String(weight)} ${String(size)}px ${fontFamily}`;
  };
  const wrap = (text: string) =>
    wrapText(text, innerWidth, (part) => context.measureText(part).width);

  // The height depends on the lines, which must be known before the canvas gets its size.
  const textSize = 18;
  const lineHeight = 26;
  setFont(textSize);
  const summary = [
    ...wrap(describeProgress(progress)),
    ...(elapsed ? wrap(`Trait blanc : ${describeElapsed(elapsed, progress)}`) : []),
  ];
  const disclaimer = wrap(progressDisclaimer);
  const summaryTop = 270;
  const disclaimerTop = summaryTop + summary.length * lineHeight + 14;
  const height = disclaimerTop + disclaimer.length * lineHeight + margin - 10;
  canvas.width = width * scale;
  canvas.height = height * scale;
  context.scale(scale, scale);
  context.textBaseline = 'top';

  const write = (text: string, x: number, y: number, ink: string) => {
    context.fillStyle = color(ink);
    context.fillText(text, x, y);
  };
  const box = (x: number, y: number, boxWidth: number, boxHeight: number) => {
    context.beginPath();
    context.roundRect(x, y, boxWidth, boxHeight, 5);
  };
  // Same convention as on the page: filled once done, dashed until then, hatched until signed.
  const fills = {
    done: (x: number, y: number, boxWidth: number, boxHeight: number) => {
      context.fillStyle = color('primary');
      box(x, y, boxWidth, boxHeight);
      context.fill();
    },
    planned: (x: number, y: number, boxWidth: number, boxHeight: number) => {
      context.fillStyle = context.strokeStyle = color('primary');
      box(x + 0.5, y + 0.5, Math.max(boxWidth - 1, 1), boxHeight - 1);
      context.globalAlpha = 0.25;
      context.fill();
      context.globalAlpha = 1;
      context.setLineDash([3, 2]);
      context.stroke();
      context.setLineDash([]);
    },
    pending: (x: number, y: number, boxWidth: number, boxHeight: number) => {
      context.save();
      context.strokeStyle = color('muted-foreground');
      box(x + 0.5, y + 0.5, Math.max(boxWidth - 1, 1), boxHeight - 1);
      context.stroke();
      context.clip();
      context.beginPath();
      for (let start = x - boxHeight; start < x + boxWidth; start += 6) {
        context.moveTo(start, y + boxHeight);
        context.lineTo(start + boxHeight, y);
      }
      context.stroke();
      context.restore();
    },
    missing: (x: number, y: number, boxWidth: number, boxHeight: number) => {
      context.fillStyle = color('muted');
      box(x, y, boxWidth, boxHeight);
      context.fill();
    },
  };

  context.fillStyle = color('card');
  context.fillRect(0, 0, width, height);
  setFont(26, 600);
  write(progressTitle, margin, margin, 'card-foreground');
  setFont(textSize);
  const dates = [
    `Situation au ${formatDate(today)}`,
    ...(anniversary === undefined ? [] : [`Date anniversaire : ${formatDate(anniversary)}`]),
    ...(generalEnd === undefined ? [] : [`${generalEndTitle} : ${formatDate(generalEnd)}`]),
  ].join(' · ');
  write(dates, margin, 80, 'muted-foreground');

  const shares = meterShares(progress);
  fills.missing(margin, 128, innerWidth, 24);
  let left = margin;
  for (const part of ['done', 'planned', 'pending'] as const) {
    const partWidth = (innerWidth * shares[part]) / 100;
    const gap = left > margin ? 2 : 0;
    if (partWidth > gap) fills[part](left + gap, 128, partWidth - gap, 24);
    left += partWidth;
  }
  if (elapsed) {
    // Same marker as on the page: white, with an outline.
    const x = margin + (innerWidth * elapsed.share) / 100;
    context.fillStyle = '#0f172a';
    box(x - 4, 122, 8, 36);
    context.fill();
    context.fillStyle = '#ffffff';
    box(x - 2, 124, 4, 32);
    context.fill();
  }

  const figures = [
    ['Faites', progress.doneHours, fills.done],
    ['Prévues', progress.plannedHours, fills.planned],
    ...(progress.pendingHours > 0
      ? ([[statusLabels.pending, progress.pendingHours, fills.pending]] as const)
      : []),
    ['Manquantes', progress.missingHours, fills.missing],
  ] as const;
  const measure = (text: string, size: number, weight?: number) => {
    setFont(size, weight);
    return context.measureText(text).width;
  };
  // The names have very different lengths: the space left is shared between the figures.
  const widths = figures.map(([name, hours]) =>
    Math.max(22 + measure(name, textSize), measure(formatHours(hours), 36, 600)),
  );
  const space = (innerWidth - widths.reduce((sum, one) => sum + one, 0)) / figures.length;
  let x = margin;
  for (const [index, [name, hours, fill]] of figures.entries()) {
    fill(x, 178, 14, 14);
    setFont(textSize);
    write(name, x + 22, 175, 'muted-foreground');
    setFont(36, 600);
    write(formatHours(hours), x, 204, 'card-foreground');
    x += (widths[index] ?? 0) + space;
  }

  setFont(textSize);
  for (const [index, line] of summary.entries()) {
    write(line, margin, summaryTop + index * lineHeight, 'card-foreground');
  }
  for (const [index, line] of disclaimer.entries()) {
    write(line, margin, disclaimerTop + index * lineHeight, 'muted-foreground');
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The browser cannot save the image.'));
    }, 'image/png');
  });
}
