import type { Progress } from '@smi/rules';
import { cn } from 'cn';
import { doneFill, missingFill, pendingFill, plannedFill } from '@/components/progress-gauge';
import { statusLabels } from '@/lib/contracts';
import { formatHours } from '@/lib/progress';

interface ProgressFiguresProps {
  progress: Progress;
  /** Fits a narrow column. */
  isCompact?: boolean;
}

/** Hours of each part of the gauge, which they explain. */
export function ProgressFigures({ progress, isCompact = false }: ProgressFiguresProps) {
  const { doneHours, plannedHours, pendingHours, missingHours } = progress;
  const figures: [name: string, hours: number, swatch: string][] = [
    ['Faites', doneHours, doneFill],
    ['Prévues', plannedHours, plannedFill],
    ['Manquantes', missingHours, missingFill],
  ];
  // Only shown when there are some.
  if (pendingHours > 0) figures.splice(2, 0, [statusLabels.pending, pendingHours, pendingFill]);
  return (
    <dl
      className={cn(
        'grid gap-x-2 gap-y-4 md:gap-x-4',
        pendingHours > 0 ? 'grid-cols-2' : 'grid-cols-3',
        pendingHours > 0 && !isCompact && 'lg:grid-cols-[repeat(4,auto)]',
      )}
    >
      {figures.map(([name, hours, swatch]) => (
        <div key={name} className="grid min-w-0 content-between gap-1">
          <dt className="flex items-center gap-1.5 text-xs text-panel-foreground sm:gap-2 sm:text-sm">
            <span
              aria-hidden="true"
              className={cn('size-3.5 shrink-0 rounded-[0.25rem]', swatch)}
            />
            {name}
          </dt>
          <dd
            className={cn(
              'font-heading text-2xl leading-tight font-bold tracking-tight',
              isCompact ? 'md:text-[1.375rem]' : 'md:text-[1.75rem]',
            )}
          >
            {formatHours(hours)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
