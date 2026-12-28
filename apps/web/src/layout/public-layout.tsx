import { useState } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { Logo } from '@/components/logo';

/** Frame of the pages that can be read without a session. */
export function PublicLayout() {
  // Each page writes its own breadcrumb there.
  const [breadcrumb, setBreadcrumb] = useState<HTMLElement | null>(null);
  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-card pt-[env(safe-area-inset-top)]">
        <div className="flex min-h-14 items-center gap-3 px-4 py-2 md:px-8">
          <Logo className="h-7 shrink-0" />
          <div ref={setBreadcrumb} className="min-w-0 flex-1" />
          <ButtonLink variant="outline" to="/">
            Se connecter
          </ButtonLink>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 py-6 md:px-8 md:py-8">
        <Outlet context={breadcrumb} />
      </main>
      <ScrollRestoration />
    </>
  );
}
