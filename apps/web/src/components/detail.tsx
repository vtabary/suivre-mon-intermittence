import type { ReactNode } from 'react';

/** Name and value, in a `<dl>`. */
export function Detail({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="font-medium break-all">{children}</dd>
    </div>
  );
}
