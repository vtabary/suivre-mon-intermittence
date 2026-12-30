import { cn } from 'cn';
import type { ComponentProps } from 'react';

/** Explains a field or a rule, more discreetly than the rest of the text. */
export const Hint = ({ className, ...props }: ComponentProps<'p'>) => (
  <p className={cn('text-xs text-hint-foreground', className)} {...props} />
);
