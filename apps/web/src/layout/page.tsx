import { ChevronRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useOutletContext } from 'react-router';

interface PageProps {
  title: string;
  /** Page that leads to this one, in addition to the home page. */
  parent?: { title: string; to: string };
  children: ReactNode;
}

const homePage = { title: 'Accueil', to: '/' };

/** Common frame of every page: title of the browser tab, and breadcrumb in the top bar. */
export function Page({ title, parent, children }: PageProps) {
  // Missing until the layout has displayed its top bar.
  const topBar = useOutletContext<HTMLElement | null>();
  return (
    <>
      <title>{`${title} · Suivre mon intermittence`}</title>
      {topBar && createPortal(<Breadcrumb title={title} parent={parent} />, topBar)}
      {children}
    </>
  );
}

function Breadcrumb({ title, parent }: Pick<PageProps, 'title'> & { parent: PageProps['parent'] }) {
  return (
    <nav aria-label="Fil d’Ariane">
      <ol className="flex items-center gap-1.5 text-sm leading-tight md:gap-2">
        {title !== homePage.title && (
          // The navigation of a phone already shows it, and the space is scarce.
          <ParentPage {...homePage} className="max-md:hidden" />
        )}
        {parent && <ParentPage {...parent} />}
        <li className="min-w-0">
          <h1 aria-current="page" className="text-base font-semibold break-words">
            {title}
          </h1>
        </li>
      </ol>
    </nav>
  );
}

interface ParentPageProps {
  title: string;
  to: string;
  className?: string;
}

function ParentPage({ title, to, className = '' }: ParentPageProps) {
  return (
    <li
      className={`flex shrink-0 items-center gap-1.5 text-muted-foreground md:gap-2 ${className}`}
    >
      <Link
        to={to}
        className="rounded-sm py-2 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        {title}
      </Link>
      <ChevronRightIcon aria-hidden="true" className="size-4" />
    </li>
  );
}
