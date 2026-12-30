import { cn } from 'cn';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Avatar } from '@/components/avatar';
import { Brand } from '@/components/logo';
import { useWideScreen } from '@/lib/media';
import { menuPath, useAccount } from '@/lib/session';

interface PageProps {
  title: string;
  /** Shows the name of the application instead of the title on a phone, which has no side column. */
  showBrand?: boolean;
  children: ReactNode;
}

/** Common frame of every page: title of the browser tab, and heading. */
export function Page({ title, showBrand = false, children }: PageProps) {
  const isWide = useWideScreen();
  const hasBrand = showBrand && !isWide;
  return (
    <>
      <title>{`${title} · Suivre mon intermittence`}</title>
      <header className="mb-5 flex min-h-11 items-center gap-3 md:mb-7">
        {hasBrand && <Brand className="flex-1" />}
        <h1
          className={cn(
            'min-w-0 flex-1 text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em] break-words md:text-[2.125rem]',
            hasBrand && 'sr-only',
          )}
        >
          {title}
        </h1>
        {!isWide && <MenuLink />}
      </header>
      {children}
    </>
  );
}

/** Leads a phone to what the bar at the bottom of the screen has no room for. */
function MenuLink() {
  const account = useAccount();
  const { pathname } = useLocation();
  if (!account || pathname === menuPath) return null;
  return (
    <Link
      to={menuPath}
      aria-label="Menu et compte"
      className="-mr-1 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <Avatar email={account.email} />
    </Link>
  );
}
