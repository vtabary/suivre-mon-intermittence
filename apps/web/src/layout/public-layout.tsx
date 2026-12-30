import { Outlet, ScrollRestoration } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { Brand } from '@/components/logo';

/** Frame of the pages that can be read without a session. */
export function PublicLayout() {
  return (
    <>
      <header className="bg-sidebar pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-[70rem] items-center justify-between gap-3 px-5 py-3">
          <Brand />
          <ButtonLink variant="outline" size="lg" to="/">
            Se connecter
          </ButtonLink>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[70rem] px-5 py-6 md:py-9">
        <Outlet />
      </main>
      <ScrollRestoration />
    </>
  );
}
