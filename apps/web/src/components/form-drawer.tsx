import { XIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from '@/components/ui/drawer';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { useWideScreen } from '@/lib/media';

/** Closes the drawer. Done once the page below is alone again. */
export type Close = () => Promise<unknown>;

interface FormDrawerProps {
  title: string;
  /** Address of the page below, which stays visible. */
  parent: string;
  children: (close: Close) => ReactNode;
}

/**
 * Shows a form over the page that opened it, from the bottom of a phone or the side of a larger
 * screen. It has an address of its own, so that going back closes it.
 */
export function FormDrawer(props: FormDrawerProps) {
  // The page below can open another drawer while this one slides out: it must not close it too.
  return <AddressedDrawer key={useLocation().pathname} {...props} />;
}

function AddressedDrawer({ title, parent, children }: FormDrawerProps) {
  const navigate = useNavigate();
  const isWide = useWideScreen();
  const [open, setOpen] = useState(true);
  // Kept from the start: a field of the form may take the focus before the drawer notes what had it.
  const [opener] = useState(() => document.activeElement);
  const [closed] = useState(() => Promise.withResolvers<undefined>());

  useEffect(() => {
    if (open) return;
    // The page below is alone again, or the person already left it.
    return () => {
      closed.resolve(undefined);
    };
  }, [open, closed]);

  useEffect(
    () => () => {
      // Once everything is removed, unless something else took the focus, such as another drawer.
      queueMicrotask(() => {
        if (document.activeElement !== document.body) return;
        if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
      });
    },
    [opener],
  );

  const close = () => {
    setOpen(false);
    return closed.promise;
  };

  return (
    <Drawer
      open={open}
      onOpenChange={(changed) => {
        if (!changed) void close();
      }}
      onOpenChangeComplete={(changed) => {
        // Only once the drawer has slid out, since leaving its address removes it.
        if (!changed) void navigate(parent, { replace: true, preventScrollReset: true });
      }}
      swipeDirection={isWide ? 'right' : 'down'}
      showSwipeHandle={!isWide}
      // A click beside the drawer would lose what was typed.
      disablePointerDismissal
    >
      <DrawerContent finalFocus={false}>
        <header className="flex items-center justify-between gap-4 border-b px-4 py-3 md:px-6">
          <DrawerTitle className="min-w-0 text-lg break-words">{title}</DrawerTitle>
          <DrawerClose render={<Button variant="ghost" size="icon-lg" aria-label="Fermer" />}>
            <XIcon />
          </DrawerClose>
        </header>
        <div
          // Dragging the fields would lose what was typed.
          data-base-ui-swipe-ignore=""
          className="grid min-h-0 gap-6 overflow-y-auto overscroll-contain p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:p-6"
        >
          {children(close)}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

interface ItemDrawerProps<Item> {
  /** Item to change. Without it, the drawer adds one. */
  id: string | undefined;
  items: Item[] | undefined;
  error: Error | null;
  addTitle: string;
  editTitle: string;
  parent: string;
  children: (item: Item | undefined, close: Close) => ReactNode;
}

/** Drawer that adds an item to a list, or changes the one that the address names. */
export function ItemDrawer<Item extends { id: string }>({
  id,
  items,
  error,
  addTitle,
  editTitle,
  parent,
  children,
}: ItemDrawerProps<Item>) {
  const item = items?.find((one) => one.id === id);
  return (
    <FormDrawer title={id === undefined ? addTitle : editTitle} parent={parent}>
      {(close) =>
        items === undefined ? (
          error ? (
            <FormError>{describeError(error)}</FormError>
          ) : (
            <Loading />
          )
        ) : id !== undefined && !item ? (
          <p>Cet élément n’existe pas, ou a été supprimé.</p>
        ) : (
          children(item, close)
        )
      }
    </FormDrawer>
  );
}
