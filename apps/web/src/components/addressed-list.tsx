import { PencilIcon, PlusIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/button-link';

interface AddressedListProps {
  id: string;
  title: string;
  /** Names the link that adds an item, for example "Ajouter un droit". */
  addLabel: string;
  addPath: string;
  /** Shown instead of the list when it has no item. */
  emptyText: string;
  /** Items of the list. */
  children: ReactNode[];
  /** Rules that apply to the list, below it. */
  notes: ReactNode;
}

/** Part of a page that lists items, each changed in a drawer that has its own address. */
export function AddressedList({
  id,
  title,
  addLabel,
  addPath,
  emptyText,
  children,
  notes,
}: AddressedListProps) {
  return (
    <section aria-labelledby={id}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 id={id} className="min-w-0 text-xl leading-tight font-bold">
          {title}
        </h2>
        <ButtonLink
          variant="secondary"
          className="h-11 shrink-0 px-4"
          to={addPath}
          preventScrollReset
          aria-label={addLabel}
        >
          <PlusIcon />
          Ajouter
        </ButtonLink>
      </div>
      {children.length === 0 ? (
        <p className="border-b py-3 text-muted-foreground">{emptyText}</p>
      ) : (
        <ul aria-labelledby={id} className="divide-y border-b">
          {children}
        </ul>
      )}
      <div className="mt-3 grid gap-2 text-sm text-muted-foreground">{notes}</div>
    </section>
  );
}

interface AddressedItemProps {
  title: string;
  detail: string;
  /** Address of the drawer. */
  to: string;
  /** Names the item in the link that changes it. */
  name: string;
}

export function AddressedItem({ title, detail, to, name }: AddressedItemProps) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
      </div>
      <Link
        to={to}
        preventScrollReset
        aria-label={`Modifier : ${name}`}
        title="Modifier"
        className="flex size-11 shrink-0 items-center justify-center rounded-md text-soft-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset"
      >
        <PencilIcon aria-hidden="true" className="size-4.5" />
      </Link>
    </li>
  );
}
