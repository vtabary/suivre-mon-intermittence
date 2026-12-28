import { EllipsisVerticalIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ActionsMenuProps {
  /** Names the button, which only shows an icon: tells what the actions apply to. */
  label: string;
  /** Items of the menu. */
  children: ReactNode;
}

/** Occasional actions on an item, next to it. The usual ones keep a button of their own. */
export function ActionsMenu({ label, children }: ActionsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-lg" aria-label={label} title={label} />}
      >
        <EllipsisVerticalIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}
