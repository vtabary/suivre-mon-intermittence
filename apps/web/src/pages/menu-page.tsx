import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheckIcon,
  BuildingIcon,
  CalendarOffIcon,
  ChevronRightIcon,
  DownloadIcon,
  InfoIcon,
  LogOutIcon,
  SettingsIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Avatar } from '@/components/avatar';
import { FormError } from '@/components/form';
import { ThemePicker } from '@/components/theme-picker';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { creditedPeriodsPath } from '@/lib/credited-periods';
import { today } from '@/lib/date';
import { employersPath, employersQuery } from '@/lib/employers';
import { currentEntitlement, entitlementsPath, entitlementsQuery } from '@/lib/entitlements';
import { exportPath } from '@/lib/export';
import { adminPath } from '@/lib/legal-notice';
import { plural } from '@/lib/payments';
import { formatDate } from '@/lib/progress';
import { aboutPath, settingsPath, useAccount, useSignOut } from '@/lib/session';

/** What the bar at the bottom of a phone has no room for. The side column replaces this page. */
export function MenuPage() {
  const account = useAccount();
  const { data: employers } = useQuery(employersQuery);
  const { data: entitlements } = useQuery(entitlementsQuery);
  const signOut = useSignOut();
  const navigate = useNavigate();
  const leave = async () => {
    try {
      await signOut.mutateAsync();
    } catch {
      // Shown below the list.
      return;
    }
    // Whoever signs in again starts from the home page, rather than from this menu.
    await navigate('/', { replace: true });
  };
  if (!account) return null;
  const current = entitlements && currentEntitlement(entitlements, today());
  return (
    <Page title="Menu">
      <div className="grid gap-6">
        <div className="flex items-center gap-3.5">
          <Avatar email={account.email} className="size-13 text-lg" />
          <div className="min-w-0">
            <p className="font-semibold break-all">{account.email}</p>
            {account.role === 'admin' && <p className="text-muted-foreground">Administrateur</p>}
          </div>
        </div>
        <section className="grid gap-2">
          <h2 className="font-sans text-[0.9375rem] font-semibold tracking-normal">Apparence</h2>
          <ThemePicker />
        </section>
        <ul className="divide-y border-b">
          <MenuItem
            to={entitlementsPath}
            icon={BadgeCheckIcon}
            label="Droits"
            detail={current && `Jusqu’au ${formatDate(current.anniversaryDate)}`}
          />
          <MenuItem
            to={creditedPeriodsPath}
            icon={CalendarOffIcon}
            label="Absences et formations"
          />
          <MenuItem
            to={employersPath}
            icon={BuildingIcon}
            label="Employeurs"
            detail={employers && plural(employers.length, 'employeur', 'employeurs')}
          />
          <MenuItem to={exportPath} icon={DownloadIcon} label="Exporter les dates" />
          <MenuItem to={settingsPath} icon={SettingsIcon} label="Réglages" />
          {account.role === 'admin' && (
            <MenuItem to={adminPath} icon={UsersIcon} label="Administration" />
          )}
          <MenuItem to={aboutPath} icon={InfoIcon} label="À propos" />
          <li>
            <button
              type="button"
              disabled={signOut.isPending}
              className={rowClass}
              onClick={() => void leave()}
            >
              <LogOutIcon aria-hidden="true" className={iconClass} />
              <span className="flex-1 font-medium">Se déconnecter</span>
            </button>
          </li>
        </ul>
        {signOut.error && <FormError>{describeError(signOut.error)}</FormError>}
      </div>
    </Page>
  );
}

interface MenuItemProps {
  to: string;
  icon: LucideIcon;
  label: string;
  detail?: string | undefined;
}

function MenuItem({ to, icon: Icon, label, detail }: MenuItemProps) {
  return (
    <li>
      <Link to={to} className={rowClass}>
        <Icon aria-hidden="true" className={iconClass} />
        <span className="min-w-0 flex-1 font-medium">
          {label}
          {detail !== undefined && (
            <>
              {' '}
              <span className="block text-sm font-normal text-muted-foreground">{detail}</span>
            </>
          )}
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0" />
      </Link>
    </li>
  );
}

const rowClass =
  'flex min-h-14.5 w-full items-center gap-3.5 rounded-sm text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-50';
const iconClass = 'size-5.5 shrink-0 text-primary';
