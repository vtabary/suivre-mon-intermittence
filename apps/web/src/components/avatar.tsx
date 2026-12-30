import { cn } from 'cn';
import { initialsOf } from '@/lib/initials';

/** Initials of an account. Its address has to be written next to it, or in its link. */
export function Avatar({ email, className }: { email: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-[0.8125rem] font-semibold text-primary-foreground',
        className,
      )}
    >
      {initialsOf(email)}
    </span>
  );
}
