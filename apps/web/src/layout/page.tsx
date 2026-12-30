import { cn } from 'cn';
import { XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Avatar } from '@/components/avatar';
import { Brand } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { useWideScreen } from '@/lib/media';
import { menuPath, useAccount } from '@/lib/session';

interface PageProps {
  title: string;
  /** Shows the name of the application instead of the title on a phone, which has no side column. */
  showBrand?: boolean;
  /** Shown beside the title of a large screen. */
  detail?: string;
  /** Same place, for what changes the page. A phone shows it in the content instead. */
  actions?: ReactNode;
  /** Leaves a page that a phone shows alone, without the menu. */
  onClose?: () => unknown;
  children: ReactNode;
}

/** Common frame of every page: title of the browser tab, and heading. */
export function Page({ title, showBrand = false, detail, actions, onClose, children }: PageProps) {
  const isWide = useWideScreen();
  const hasBrand = showBrand && !isWide;
  return (
    <>
      <title>{`${title} · Suivre mon intermittence`}</title>
      <header
        className={cn(
          'flex min-h-11 items-center gap-3',
          hasBrand
            ? // Up to the edges of the screen, and joined to the panel that the page starts with.
              '-mx-5 -mt-[calc(0.875rem+env(safe-area-inset-top))] bg-panel px-5 pt-[calc(0.875rem+env(safe-area-inset-top))] pb-4 text-white [--logo-lit:var(--panel-accent)] [--logo-stage:#ffffff] [--logo-unlit:#2b7787]'
            : 'mb-5 md:mb-7',
        )}
      >
        {hasBrand && <Brand className="flex-1" />}
        {!isWide && onClose && (
          <Button
            variant="ghost"
            size="icon-lg"
            className="-mr-2 -ml-3 size-11"
            aria-label="Fermer"
            onClick={() => void onClose()}
          >
            <XIcon />
          </Button>
        )}
        <h1
          className={cn(
            'min-w-0 flex-1 text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em] break-words md:text-[2.125rem]',
            hasBrand && 'sr-only',
          )}
        >
          {title}
        </h1>
        {isWide && detail !== undefined && (
          <p className="text-[0.9375rem] text-muted-foreground first-letter:uppercase">{detail}</p>
        )}
        {isWide && actions}
        {!isWide && !onClose && <MenuLink isOnPanel={hasBrand} />}
      </header>
      {children}
    </>
  );
}

/** Leads a phone to what the bar at the bottom of the screen has no room for. */
function MenuLink({ isOnPanel }: { isOnPanel: boolean }) {
  const account = useAccount();
  const { pathname } = useLocation();
  if (!account || pathname === menuPath) return null;
  return (
    <Link
      to={menuPath}
      aria-label="Menu et compte"
      className={cn(
        '-mr-1 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-[3px]',
        isOnPanel ? 'focus-visible:ring-white' : 'focus-visible:ring-ring',
      )}
    >
      <Avatar
        email={account.email}
        className={isOnPanel ? 'bg-panel-accent text-panel-accent-foreground' : ''}
      />
    </Link>
  );
}
