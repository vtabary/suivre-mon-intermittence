import type { Progress } from '@smi/rules';
import { cn } from 'cn';
import { markerFill } from '@/components/progress-gauge';
import { describeElapsed, type ElapsedPeriod } from '@/lib/progress';

interface ElapsedNoteProps {
  elapsed: ElapsedPeriod;
  progress: Progress;
}

/** Explains the marker of the gauge. */
export const ElapsedNote = ({ elapsed, progress }: ElapsedNoteProps) => (
  <p className="flex items-start gap-3 text-sm text-panel-foreground">
    <span aria-hidden="true" className={cn('mx-1 mt-0.5 h-4', markerFill)} />
    <span>{describeElapsed(elapsed, progress)}</span>
  </p>
);
