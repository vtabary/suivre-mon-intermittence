import type { ComponentProps } from 'react';

/** Explains a field or a rule, more discreetly than the rest of the text. */
export const Hint = (props: ComponentProps<'p'>) => (
  <p className="text-xs text-hint-foreground" {...props} />
);
