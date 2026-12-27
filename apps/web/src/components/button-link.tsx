import { cn } from 'cn';
import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, 'className'> &
  VariantProps<typeof buttonVariants> & { className?: string };

/** Link that looks like a button. The button itself would be announced as one, and not as a link. */
export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return (
    <Link
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
