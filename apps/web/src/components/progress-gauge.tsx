import type { Progress } from '@smi/rules';
import { cn } from 'cn';
import { meterShares, type ElapsedPeriod } from '@/lib/progress';

// Same convention as the calendar: filled once done, dashed until then.
export const doneFill = 'bg-panel-accent';
export const plannedFill = 'border border-dashed border-panel-accent bg-panel-accent/25';
// Hatched, and paler than what is signed.
export const pendingFill =
  'border border-panel-foreground bg-[repeating-linear-gradient(-45deg,var(--panel-foreground)_0_2px,transparent_2px_6px)]';
export const missingFill = 'bg-panel-track';

// White on the hours done, with an outline that keeps it visible on the rest of the bar.
export const markerFill = 'w-1 shrink-0 rounded-full bg-white ring-2 ring-slate-900';

interface ProgressGaugeProps {
  progress: Progress;
  /** Without it, the bar has no marker. */
  elapsed: ElapsedPeriod | undefined;
}

/**
 * Share of the required hours, with a marker for the share of the period that is over. The texts
 * below say the same to screen readers.
 */
export function ProgressGauge({ progress, elapsed }: ProgressGaugeProps) {
  const { done, planned, pending } = meterShares(progress);
  const parts: [string, number][] = [
    [doneFill, done],
    [plannedFill, planned],
    [pendingFill, pending],
  ];
  return (
    <div aria-hidden="true" className="relative">
      <div className={cn('flex h-4 gap-0.5 overflow-hidden rounded-sm', missingFill)}>
        {parts.map(
          ([fill, width]) =>
            width > 0 && (
              <span
                key={fill}
                className={cn('rounded-sm', fill)}
                style={{ width: `${String(width)}%` }}
              />
            ),
        )}
      </div>
      {elapsed && (
        <span
          data-slot="elapsed-marker"
          className={cn('absolute -inset-y-1 -translate-x-1/2', markerFill)}
          style={{ left: `${String(elapsed.share)}%` }}
        />
      )}
    </div>
  );
}
