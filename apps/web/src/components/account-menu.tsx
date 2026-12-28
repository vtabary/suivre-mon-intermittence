import { InfoIcon, LogOutIcon, SettingsIcon } from 'lucide-react';
import { Link } from 'react-router';
import { FormError } from '@/components/form';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { describeError } from '@/lib/api';
import { initialsOf } from '@/lib/initials';
import { aboutPath, settingsPath, useAccount, useSignOut } from '@/lib/session';

/** Shows who is signed in, and opens the settings, the about page or signs out. */
export function AccountMenu() {
  const account = useAccount();
  const { mutate, reset, isPending, error } = useSignOut();
  if (!account) return null;
  const { email, role } = account;

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) reset();
      }}
    >
      <DropdownMenuTrigger
        aria-label="Menu du compte"
        className="shrink-0 rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <Avatar email={email} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <div className="flex items-center gap-3 p-2">
          <Avatar email={email} />
          <div className="min-w-0 text-sm">
            <p className="font-medium break-all">{email}</p>
            {role === 'admin' && <p className="text-muted-foreground">Administrateur</p>}
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuLinkItem render={<Link to={settingsPath} />}>
          <SettingsIcon />
          Réglages
        </DropdownMenuLinkItem>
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

function Avatar({ email }: { email: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
    >
      {initialsOf(email)}
    </span>
  );
}
