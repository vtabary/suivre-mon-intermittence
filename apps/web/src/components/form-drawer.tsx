import { XIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from '@/components/ui/drawer';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { useWideScreen } from '@/lib/media';

/** Time that the drawer takes to slide out. */
const closingDelay = 500;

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
export function FormDrawer({ title, parent, children }: FormDrawerProps) {
  const navigate = useNavigate();
  const isWide = useWideScreen();
  const [open, setOpen] = useState(true);
  const [opener] = useState(() => document.activeElement);
  const [closed] = useState(() => Promise.withResolvers<undefined>());

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => {
      void navigate(parent, { replace: true, preventScrollReset: true });
    }, closingDelay);
    // The page below is alone again, or the person already left it.
    return () => {
      clearTimeout(timer);
      closed.resolve(undefined);
    };
  }, [open, navigate, parent, closed]);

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
      direction={isWide ? 'right' : 'bottom'}
      // Dragging the content would prevent from selecting text.
      handleOnly
      autoFocus
    >
      <DrawerContent
        aria-describedby={undefined}
        // A click beside the drawer would lose what was typed.
        onPointerDownOutside={(event) => {
          event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
        }}
      >
        <header className="flex items-center justify-between gap-4 border-b px-4 py-3 md:px-6">
          <DrawerTitle className="min-w-0 text-lg break-words">{title}</DrawerTitle>
          <DrawerClose asChild>
            <Button type="button" variant="ghost" size="icon-lg" aria-label="Fermer">
              <XIcon />
            </Button>
          </DrawerClose>
        </header>
        <div className="grid min-h-0 gap-6 overflow-y-auto overscroll-contain p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:p-6">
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
