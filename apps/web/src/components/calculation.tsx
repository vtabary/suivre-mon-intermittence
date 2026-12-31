import type { ReactNode } from 'react';

/** Group of lines, with its title. */
export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-1 text-base font-bold">{title}</h3>
      <div className="divide-y">{children}</div>
    </section>
  );
}

interface LineProps {
  name: string;
  value: string;
  isTotal?: boolean;
  children?: ReactNode;
}

/** Value of a calculation, and how it was found. */
export function Line({ name, value, isTotal = false, children }: LineProps) {
  return (
    <div className="grid gap-1 py-3">
      <p
        className={
          isTotal
            ? 'flex justify-between gap-4 font-bold'
            : 'flex justify-between gap-4 font-medium'
        }
      >
        <span>{name}</span>
        <span className="shrink-0">{value}</span>
      </p>
      {children}
    </div>
  );
}
