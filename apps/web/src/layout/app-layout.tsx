import { cn } from 'cn';
import { BuildingIcon, CalendarDaysIcon, FileTextIcon, HouseIcon, UsersIcon } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { AccountMenu } from '@/components/account-menu';
import { Logo } from '@/components/logo';
import { calendarPath } from '@/lib/calendar';
import { contractsPath } from '@/lib/contracts';
import { employersPath } from '@/lib/employers';
import { useAccount } from '@/lib/session';

const adminPath = '/administration';
const navigation = [
  { to: '/', label: 'Accueil', icon: HouseIcon },
  { to: calendarPath, label: 'Calendrier', icon: CalendarDaysIcon },
  { to: contractsPath, label: 'Contrats', icon: FileTextIcon },
  { to: employersPath, label: 'Employeurs', icon: BuildingIcon },
];
const adminNavigation = [
  ...navigation,
  { to: adminPath, label: 'Administration', icon: UsersIcon },
];

/**
 * Top bar with the breadcrumb and the account. The navigation is at the bottom of a phone, and in a
 * side column from the `md` breakpoint.
 */
export function AppLayout() {
  const links = useAccount()?.role === 'admin' ? adminNavigation : navigation;
  // Each page writes its own breadcrumb there.
  const [breadcrumb, setBreadcrumb] = useState<HTMLElement | null>(null);
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[16rem_1fr]">
      <a
        href="#content"
        className="sr-only z-30 rounded-md bg-primary text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-4 focus:py-2"
      >
        Aller au contenu
      </a>
      <div className="md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:overflow-y-auto md:border-r md:bg-card">
        <p className="hidden items-center gap-3 px-6 py-6 leading-tight font-bold tracking-tight md:flex">
          <Logo className="h-9 shrink-0" />
          <span>
            <span className="font-normal">Suivre mon</span>
            <br />
            intermittence
          </span>
        </p>
        <nav
          aria-label="Navigation principale"
          className="fixed inset-x-0 bottom-0 z-10 border-t bg-card pb-[env(safe-area-inset-bottom)] md:static md:flex-1 md:border-t-0 md:px-3 md:pb-3"
        >
          <ul className="flex md:h-full md:flex-col md:gap-1">
            {links.map(({ to, label, icon: Icon }) => (
              <li
                key={to}
                // At the bottom of the side column, away from the everyday pages.
                className={cn('flex-1 md:flex-none', to === adminPath && 'md:mt-auto')}
              >
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-14 flex-col items-center justify-center gap-1 px-0.5 text-[0.6875rem] font-medium max-[359px]:text-[0.5625rem] outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset md:min-h-10 md:flex-row md:justify-start md:gap-3 md:rounded-md md:px-3 md:text-sm',
                      isActive
                        ? 'text-primary md:bg-accent md:text-accent-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )
                  }
                >
                  <Icon aria-hidden="true" className="size-5 md:size-4" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b bg-card pt-[env(safe-area-inset-top)]">
          <div className="flex min-h-14 items-center gap-3 px-4 py-2 md:px-8">
            <Logo className="h-7 shrink-0 md:hidden" />
            <div ref={setBreadcrumb} className="min-w-0 flex-1" />
            <AccountMenu />
          </div>
        </header>
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-4xl px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] outline-none md:px-8 md:py-8"
        >
          <Outlet context={breadcrumb} />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
