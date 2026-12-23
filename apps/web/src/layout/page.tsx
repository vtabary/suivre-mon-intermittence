import type { ReactNode } from 'react';

interface PageProps {
  title: string;
  children: ReactNode;
}

/** Common frame of every page: heading and browser tab title. */
export function Page({ title, children }: PageProps) {
  return (
    <>
      <title>{`${title} · Suivre mon intermittence`}</title>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </>
  );
}
