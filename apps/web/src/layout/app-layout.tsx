import { cn } from 'cn';
import {
  BuildingIcon,
  CalendarDaysIcon,
  EuroIcon,
  FileTextIcon,
  HouseIcon,
  PlusIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router';
import { AccountMenu } from '@/components/account-menu';
import { ButtonLink } from '@/components/button-link';
import { Brand } from '@/components/logo';
import { calendarPath } from '@/lib/calendar';
import { contractsPath, contractsQuery, newContractPath } from '@/lib/contracts';
import { today } from '@/lib/date';
import { employersPath } from '@/lib/employers';
import { entitlementsPath } from '@/lib/entitlements';
import { useWideScreen } from '@/lib/media';
import { listLate, paymentsPath, plural } from '@/lib/payments';
import { progressDetailPath } from '@/lib/progress';
import { scrollKeyOf, type ScrollState } from '@/lib/scroll';

interface Section {
  to: string;
  label: string;
  icon: LucideIcon;
}

/** What a route tells about its page. */
export interface PageHandle {
  /** Has its own bar at the bottom of the screen, which replaces the navigation of a phone. */
  hasOwnBar?: boolean;
  /** Covers the whole screen, without any navigation. */
  isAlone?: boolean;
}

const home: Section = { to: '/', label: 'Accueil', icon: HouseIcon };
const calendar: Section = { to: calendarPath, label: 'Calendrier', icon: CalendarDaysIcon };
const contracts: Section = { to: contractsPath, label: 'Contrats', icon: FileTextIcon };
const payments: Section = { to: paymentsPath, label: 'Paiements', icon: EuroIcon };

const sections: Section[] = [
  home,
  calendar,
  contracts,
  payments,
  { to: entitlementsPath, label: 'Droits et absences', icon: ShieldCheckIcon },
  { to: employersPath, label: 'Employeurs', icon: BuildingIcon },
];

/**
 * The navigation is in a side column from the `md` breakpoint. A phone has the main pages in a bar
 * at the bottom, and the others in the page of the menu.
 */
export function AppLayout() {
  const isWide = useWideScreen();
  const handles = useMatches().map(({ handle }) => handle as PageHandle | undefined);
  const hasOwnBar = handles.some((handle) => handle?.hasOwnBar);
  if (handles.some((handle) => handle?.isAlone)) {
    return (
      <>
        <Outlet />
        <ScrollRestoration getKey={scrollKeyOf} />
      </>
    );
  }
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15.5rem_1fr]">
      <a
        href="#content"
        className="sr-only z-30 rounded-md bg-primary text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-4 focus:py-2"
      >
        Aller au contenu
      </a>
      {isWide && <SideColumn />}
      <main
        id="content"
        tabIndex={-1}
        className={cn(
          'min-w-0 px-5 pt-[calc(0.875rem+env(safe-area-inset-top))] outline-none md:px-[clamp(1.25rem,3.5vw,3.5rem)] md:pt-9',
          hasOwnBar ? 'xl:pb-10' : 'pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-10',
        )}
      >
        <div className="mx-auto max-w-[70rem]">
          <Outlet />
        </div>
      </main>
      {!isWide && !hasOwnBar && <BottomBar />}
      <ScrollRestoration getKey={scrollKeyOf} />
    </div>
  );
}

function SideColumn() {
  return (
    <div className="sticky top-0 flex h-dvh flex-col gap-6 overflow-y-auto bg-sidebar px-4 pt-7 pb-5">
      <Link to="/" className={cn('rounded-md px-2', focusClass)}>
        <Brand />
      </Link>
      <ButtonLink className="h-11.5 text-[0.9375rem]" {...useNewContractLink()}>
        <PlusIcon className="size-4.5" />
        Ajouter un contrat
      </ButtonLink>
      <nav aria-label="Navigation principale">
        <ul className="grid gap-1">
          {sections.map((section) => (
            <li key={section.to}>
              <SideLink section={section} />
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-auto">
        <AccountMenu />
      </div>
    </div>
  );
}

function SideLink({ section }: { section: Section }) {
  const { to, label, icon: Icon } = section;
  const isCurrent = useCurrentPath() === to;
  return (
    <Link
      to={to}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] leading-tight',
        focusClass,
        isCurrent
          ? 'bg-sidebar-active font-semibold text-primary'
          : 'font-medium text-soft-foreground hover:bg-sidebar-active/50 hover:text-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-4.75 shrink-0" />
      <span className="flex-1">{label}</span>
      {section === payments && <LateCount className="min-w-6 px-1.5 py-0.5 text-xs" />}
    </Link>
  );
}

function BottomBar() {
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-10 border-t bg-card px-1 pt-1.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]"
    >
      <ul className="grid grid-cols-5">
        <BottomLink section={home} />
        <BottomLink section={calendar} />
        <li className="flex items-center justify-center">
          <Link
            aria-label="Ajouter un contrat"
            className="flex size-13 items-center justify-center rounded-xl bg-primary text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            {...useNewContractLink()}
          >
            <PlusIcon aria-hidden="true" strokeWidth={2.4} className="size-6.5" />
          </Link>
        </li>
        <BottomLink section={contracts} />
        <BottomLink section={payments} />
      </ul>
    </nav>
  );
}

function BottomLink({ section }: { section: Section }) {
  const { to, label, icon: Icon } = section;
  const isCurrent = useCurrentPath() === to;
  return (
    <li>
      <Link
        to={to}
        aria-current={isCurrent ? 'page' : undefined}
        className={cn(
          'relative flex min-h-15 flex-col items-center justify-center gap-1 rounded-md text-xs max-[359px]:text-[0.6875rem]',
          focusClass,
          isCurrent ? 'font-semibold text-primary' : 'font-medium text-muted-foreground',
        )}
      >
        <Icon aria-hidden="true" strokeWidth={isCurrent ? 2.2 : 1.8} className="size-5.5" />
        {label}
        {section === payments && (
          <LateCount className="absolute top-1 left-[calc(50%+0.375rem)] px-1.25 text-[0.6875rem] leading-4.25" />
        )}
      </Link>
    </li>
  );
}

/** Number of contracts that the page of the payments counts in what is left to pay. */
function LateCount({ className }: { className: string }) {
  const { data } = useQuery(contractsQuery);
  const count = data ? listLate(data, today()).length : 0;
  if (count === 0) return null;
  return (
    <span
      className={cn('rounded-full bg-danger text-center font-semibold text-white', className)}
      title={plural(count, 'contrat à payer', 'contrats à payer')}
    >
      {count}
      <span className="sr-only"> {count > 1 ? 'contrats' : 'contrat'} à payer</span>
    </span>
  );
}

/** Opens the form, which comes back to the list of the contracts with its filters. */
function useNewContractLink() {
  const location = useLocation();
  const isOnList = location.pathname === contractsPath;
  return {
    to: { pathname: newContractPath, search: isOnList ? location.search : '' },
    state: isOnList ? ({ openerKey: scrollKeyOf(location) } satisfies ScrollState) : undefined,
  };
}

/** Address of the open section: the most precise one, as some are below the contracts. */
function useCurrentPath(): string | undefined {
  const { pathname } = useLocation();
  if (pathname === progressDetailPath) return home.to;
  return sections
    .map(({ to }) => to)
    .filter((to) => pathname === to || (to !== '/' && pathname.startsWith(`${to}/`)))
    .sort((a, b) => b.length - a.length)[0];
}

const focusClass =
  'outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset';
