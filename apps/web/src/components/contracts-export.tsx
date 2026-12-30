import { useQuery } from '@tanstack/react-query';
import { DownloadIcon, UploadIcon } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { ActionsMenu } from '@/components/actions-menu';
import { ButtonLink } from '@/components/button-link';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem, DropdownMenuLinkItem } from '@/components/ui/dropdown-menu';
import { filterContracts, readFilter } from '@/lib/contract-filter';
import { contractsQuery } from '@/lib/contracts';
import { today } from '@/lib/date';
import { downloadText } from '@/lib/download';
import { employersQuery } from '@/lib/employers';
import { exportEntries, exportFileName } from '@/lib/export';
import { importPath } from '@/lib/import';
import { filterEntries, listEntries, plural } from '@/lib/payments';

/** Dates of the contracts that the list shows, within its period, and the way to save them. */
function useExport() {
  const { data: contracts = [] } = useQuery(contractsQuery);
  const { data: employers = [] } = useQuery(employersQuery);
  const [params] = useSearchParams();
  const now = today();
  const filter = readFilter(params, employers);
  const { from, to } = filter;
  const shown = filterContracts(contracts, filter, now, employers);
  const entries = filterEntries(listEntries(shown, now), { from, to });
  return {
    count: entries.length,
    hasPeriod: from !== undefined || to !== undefined,
    save: () => {
      downloadText(
        exportFileName({ from, to }),
        'text/csv;charset=utf-8',
        exportEntries(entries, employers),
      );
    },
  };
}

const listButtonClass = 'h-11 border-input bg-card px-4 text-[0.9375rem]';

/** Occasional actions on the list, that a large screen has room for. */
export function ListButtons() {
  const { count, save } = useExport();
  return (
    <div className="flex flex-wrap justify-end gap-2.5">
      <ButtonLink
        variant="outline"
        to={importPath}
        aria-label="Importer des contrats"
        className={listButtonClass}
      >
        <UploadIcon />
        <span>
          Importer<span className="max-lg:hidden"> des contrats</span>
        </span>
      </ButtonLink>
      <Button
        variant="outline"
        aria-label="Exporter les dates"
        className={listButtonClass}
        disabled={count === 0}
        onClick={save}
      >
        <DownloadIcon />
        <span>
          Exporter<span className="max-lg:hidden"> les dates</span>
        </span>
      </Button>
    </div>
  );
}

/** Same on a phone. */
export function ListMenu() {
  const { count, save } = useExport();
  return (
    <ActionsMenu label="Actions sur la liste">
      <DropdownMenuLinkItem render={<Link to={importPath} />}>
        <UploadIcon />
        Importer des contrats
      </DropdownMenuLinkItem>
      <DropdownMenuItem disabled={count === 0} onClick={save}>
        <DownloadIcon />
        Exporter les dates
      </DropdownMenuItem>
    </ActionsMenu>
  );
}

/** Tells what the file contains, which the filters decide. */
export function ExportNote() {
  const { count, hasPeriod } = useExport();
  return (
    <p className="text-sm text-muted-foreground">
      {count === 0 ? (
        `Aucune date à exporter${hasPeriod ? ' dans cette période' : ''}.`
      ) : (
        <>
          « Exporter les dates » enregistre un fichier CSV, pour LibreOffice ou Excel, avec{' '}
          {plural(count, 'date', 'dates')} : celles des contrats affichés
          {hasPeriod && ', dans la période choisie'}. Un cachet y compte pour 12 h. Les heures sont
          celles saisies, avant les plafonds appliqués par France Travail.
        </>
      )}
    </p>
  );
}
