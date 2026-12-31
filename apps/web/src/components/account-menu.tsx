import { DownloadIcon, InfoIcon, LogOutIcon, SettingsIcon, UsersIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Avatar } from '@/components/avatar';
import { FormError } from '@/components/form';
import { ThemeMenuGroup } from '@/components/theme-picker';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { describeError } from '@/lib/api';
import { installPath, useInstallOffer } from '@/lib/install';
import { adminPath } from '@/lib/legal-notice';
import { aboutPath, settingsPath, useAccount, useSignOut } from '@/lib/session';

/** At the bottom of the side column: who is signed in, the theme, and the pages of the account. */
export function AccountMenu() {
  const account = useAccount();
  const canInstall = useInstallOffer();
  const { mutate, reset, isPending, error } = useSignOut();
  if (!account) return null;
  const { email, role } = account;

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) reset();
      }}
    >
      <DropdownMenuTrigger className="flex min-h-13 w-full items-center gap-3 rounded-md px-2.5 py-1.5 text-left text-sm outline-none hover:bg-sidebar-active/50 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset">
        <Avatar email={email} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{email}</span>{' '}
          <span className="block text-[0.8125rem] text-muted-foreground">Compte et apparence</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" sideOffset={8} className="w-72 rounded-xl p-2">
        <div className="px-2 pt-1 pb-2 text-sm">
          <p className="font-medium break-all">{email}</p>
          {role === 'admin' && <p className="text-muted-foreground">Administrateur</p>}
        </div>
        <ThemeMenuGroup />
        <DropdownMenuSeparator className="mx-0 my-2" />
        {role === 'admin' && (
          <DropdownMenuLinkItem render={<Link to={adminPath} />}>
            <UsersIcon />
            Administration
          </DropdownMenuLinkItem>
        )}
        <DropdownMenuLinkItem render={<Link to={settingsPath} />}>
          <SettingsIcon />
          Réglages
        </DropdownMenuLinkItem>
        {canInstall && (
          <DropdownMenuLinkItem render={<Link to={installPath} />}>
            <DownloadIcon />
            Installer l’application
          </DropdownMenuLinkItem>
        )}
        <DropdownMenuLinkItem render={<Link to={aboutPath} />}>
          <InfoIcon />À propos
        </DropdownMenuLinkItem>
        <DropdownMenuItem
          // Stays open to show a failure. A success replaces the whole page.
          closeOnClick={false}
          disabled={isPending}
          onClick={() => {
            mutate();
          }}
        >
          <LogOutIcon />
          Se déconnecter
        </DropdownMenuItem>
        {error && (
          <div className="p-2">
            <FormError>{describeError(error)}</FormError>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
