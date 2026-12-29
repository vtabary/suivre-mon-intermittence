import { DAILY_CACHET_HOURS } from '@smi/rules';
import {
  annexeSchema,
  contractStatusSchema,
  importMaxContracts,
  importMaxEntries,
  type Contract,
  type Employer,
} from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftIcon, DownloadIcon, TriangleAlertIcon, UploadIcon } from 'lucide-react';
import { cn } from 'cn';
import { useState } from 'react';
import { ButtonLink } from '@/components/button-link';
import { AnnexeBadge } from '@/components/contract-badges';
import { Field, FormError, SelectField, TextField } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import {
  annexeLabels,
  contractsPage,
  contractsPath,
  contractsQuery,
  importContracts,
  lastAnnexe,
  statusLabels,
  summarize,
} from '@/lib/contracts';
import { decodeText } from '@/lib/csv';
import { formatPeriod, today } from '@/lib/date';
import { downloadText } from '@/lib/download';
import { employersQuery } from '@/lib/employers';
import {
  groupContracts,
  listUnknownEmployers,
  readTable,
  writeTemplate,
  type ContractDraft,
  type ImportDefaults,
  type ReadTable,
} from '@/lib/import';
import { plural } from '@/lib/payments';

/** Creates several contracts at once from a table. */
export function ImportPage() {
  const contracts = useQuery(contractsQuery);
  const employers = useQuery(employersQuery);
  const error = contracts.error ?? employers.error;
  return (
    <Page title="Importer des contrats" parent={contractsPage}>
      <div className="grid gap-6">
        <ButtonLink variant="outline" size="lg" className="justify-self-start" to={contractsPath}>
          <ArrowLeftIcon />
          Retour aux contrats
        </ButtonLink>
        {error && <FormError>{describeError(error)}</FormError>}
        {contracts.data && employers.data ? (
          <ImportForm contracts={contracts.data} employers={employers.data} />
        ) : (
          !error && <Loading />
        )}
      </div>
    </Page>
  );
}

interface ImportFormProps {
  contracts: Contract[];
  employers: Employer[];
}

function ImportForm({ contracts, employers }: ImportFormProps) {
  const client = useQueryClient();
  const [text, setText] = useState('');
  const [defaults, setDefaults] = useState<ImportDefaults>(() => ({
    annexe: lastAnnexe(contracts) ?? '10',
    status: 'signed',
  }));
  /** Table that is checked. Any change of what it comes from discards it. */
  const [table, setTable] = useState<ReadTable>();
  const [fileProblem, setFileProblem] = useState<string>();
  const [fileKey, setFileKey] = useState(0);
  const {
    mutate,
    isPending,
    error,
    data: importedCount,
    reset,
  } = useMutation({
    mutationFn: async (drafts: ContractDraft[]) => {
      await importContracts({ contracts: drafts.map(({ contract }) => contract) });
      return drafts.length;
    },
    onSuccess: async () => {
      setTable(undefined);
      setText('');
      setFileKey((key) => key + 1);
      await Promise.all(
        [contractsQuery, employersQuery].map(({ queryKey }) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
  const discard = () => {
    setTable(undefined);
    setFileProblem(undefined);
    reset();
  };
  const changeDefaults = (changes: Partial<ImportDefaults>) => {
    setDefaults({ ...defaults, ...changes });
    discard();
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Votre tableau</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <TableFormat />
          <form
            aria-label="Votre tableau"
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              discard();
              setTable(readTable(text, defaults, today()));
            }}
          >
            <Field
              key={fileKey}
              label="Fichier CSV"
              type="file"
              className="h-11 py-2.5"
              accept=".csv,.tsv,.txt,text/csv"
              required={false}
              disabled={isPending}
              hint="Son contenu s’affiche dessous, où il peut être corrigé. Depuis Excel ou LibreOffice, enregistrez d’abord le tableau au format CSV."
              onClick={(event) => {
                // Lets the same file be chosen again, once corrected.
                event.currentTarget.value = '';
              }}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                discard();
                file.arrayBuffer().then(
                  (bytes) => {
                    setText(decodeText(bytes));
                  },
                  () => {
                    setFileProblem('Ce fichier n’a pas pu être lu.');
                  },
                );
              }}
            />
            {fileProblem !== undefined && <FormError>{fileProblem}</FormError>}
            <TextField
              label="Ou tableau copié depuis un tableur"
              required
              disabled={isPending}
              rows={8}
              wrap="off"
              spellCheck={false}
              className="field-sizing-fixed max-h-96 font-mono"
              value={text}
              hint="Copiez les cases, avec la ligne qui nomme les colonnes, puis collez-les ici."
              onChange={(event) => {
                setText(event.target.value);
                discard();
              }}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField
                label="Annexe par défaut"
                value={defaults.annexe}
                hint="Pour les lignes sans annexe."
                options={annexeSchema.options.map((one) => [one, annexeLabels[one]])}
                onValueChange={(annexe) => {
                  changeDefaults({ annexe: annexeSchema.parse(annexe) });
                }}
              />
              <SelectField
                label="Statut par défaut"
                value={defaults.status}
                hint="Pour les lignes sans statut."
                options={contractStatusSchema.options.map((one) => [one, statusLabels[one]])}
                onValueChange={(status) => {
                  changeDefaults({ status: contractStatusSchema.parse(status) });
                }}
              />
            </div>
            <Button type="submit" size="lg" className="justify-self-start" disabled={isPending}>
              Vérifier le tableau
            </Button>
          </form>
          {importedCount !== undefined && (
            <p role="status" className="text-sm font-medium">
              {plural(importedCount, 'contrat importé', 'contrats importés')}.
            </p>
          )}
        </CardContent>
      </Card>
      {table && (
        <Preview
          table={table}
          contracts={contracts}
          employers={employers}
          isPending={isPending}
          error={error}
          onImport={mutate}
        />
      )}
    </>
  );
}

/** Explains the columns, and gives an example. */
function TableFormat() {
  return (
    <div className="grid gap-3 text-sm">
      <p>
        Le tableau a une ligne par date, et sa première ligne nomme les colonnes, dans n’importe
        quel ordre. Un fichier obtenu par « Exporter les dates » convient aussi.
      </p>
      <ul className="grid list-disc gap-1 pl-5 text-muted-foreground">
        <li>
          <strong>Date</strong> et <strong>Employeur</strong> sont obligatoires. Une date s’écrit
          01/06/2026.
        </li>
        <li>
          <strong>Heures</strong> : par exemple 7,5. Sans heures, la date est un cachet de{' '}
          {DAILY_CACHET_HOURS} h, possible seulement en annexe 10. <strong>Base</strong>{' '}
          (facultative) : Cachet ou Heures.
        </li>
        <li>
          <strong>Début du contrat</strong> et <strong>Fin du contrat</strong> : les lignes de mêmes
          employeur, libellé, annexe, début et fin forment un seul contrat. Sans début ni fin, le
          contrat dure le jour de la date.
        </li>
        <li>
          <strong>Annexe</strong> : 10, 8, Enseignement ou Régime général. <strong>Statut</strong> :
          Signé ou En attente de signature.
        </li>
        <li>
          Facultatives : <strong>Libellé</strong>, <strong>Brut</strong> (en euros),{' '}
          <strong>Répétition</strong> (Oui ou Non) et <strong>Payé le</strong>.
        </li>
        <li>
          Au plus {importMaxEntries} dates et {importMaxContracts} contrats à la fois.
        </li>
      </ul>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="justify-self-start"
        onClick={() => {
          downloadText('modele-import.csv', 'text/csv;charset=utf-8', writeTemplate());
        }}
      >
        <DownloadIcon />
        Télécharger un modèle
      </Button>
    </div>
  );
}

/** For what deserves a check, without being an error. */
const warningColor = 'bg-orange-100 text-orange-900 dark:bg-orange-400/20 dark:text-orange-200';

/** A long list of problems often has a single cause: the first ones are enough. */
const maxShownProblems = 20;

interface PreviewProps extends ImportFormProps {
  table: ReadTable;
  isPending: boolean;
  error: Error | null;
  onImport: (drafts: ContractDraft[]) => void;
}

/** Shows what the table contains before anything is saved. */
function Preview({ table, contracts, employers, isPending, error, onImport }: PreviewProps) {
  const [choices, setChoices] = useState<ReadonlyMap<string, string>>(new Map());
  /** Contracts that were ticked or unticked by hand. */
  const [ticks, setTicks] = useState<ReadonlyMap<string, boolean>>(new Map());

  const { rows, ignoredColumns } = table;
  // The lines are only gathered once each of them is understood.
  const { drafts, problems } =
    table.problems.length > 0
      ? { drafts: [], problems: table.problems }
      : groupContracts(rows, employers, choices, contracts);
  const isTicked = ({ key, isLikelyDuplicate }: ContractDraft) =>
    ticks.get(key) ?? !isLikelyDuplicate;
  const selected = drafts.filter(isTicked);
  const dateCount = selected.reduce((total, { contract }) => total + contract.entries.length, 0);
  const unknownEmployers = problems.length > 0 ? [] : listUnknownEmployers(rows, employers);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Vérification</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        {ignoredColumns.length > 0 && (
          <p className="text-sm break-words text-muted-foreground">
            Colonnes ignorées, car inconnues : {ignoredColumns.join(', ')}.
          </p>
        )}
        {problems.length > 0 && (
          <div role="alert" className="grid gap-2 text-sm">
            <p className="font-medium text-destructive">
              {plural(problems.length, 'erreur', 'erreurs')} à corriger dans le tableau. Rien ne
              peut être importé d’ici là.
            </p>
            <ul className="grid list-disc gap-1 pl-5 break-words">
              {problems.slice(0, maxShownProblems).map((problem, index) => (
                <li key={index}>{problem}</li>
              ))}
            </ul>
            {problems.length > maxShownProblems && (
              <p>Et {problems.length - maxShownProblems} de plus.</p>
            )}
          </div>
        )}
        {unknownEmployers.length > 0 && (
          <fieldset className="grid min-w-0 gap-5 rounded-lg border p-4" disabled={isPending}>
            <legend className="px-1 font-medium">Employeurs à préciser</legend>
            <p className="text-sm text-muted-foreground">
              Ces noms ne correspondent à aucun de vos employeurs, ou à plusieurs. Un employeur créé
              ici n’a pas de numéro SIRET : il s’ajoute ensuite dans la page « Employeurs ».
            </p>
            {unknownEmployers.map(({ key, name }) => (
              <SelectField
                key={key}
                label={name}
                required={false}
                value={choices.get(key) ?? ''}
                options={[
                  ['', 'Créer cet employeur'],
                  ...employers.map((one): [string, string] => [one.id, one.name]),
                ]}
                onValueChange={(id) => {
                  setChoices(new Map(choices).set(key, id));
                }}
              />
            ))}
          </fieldset>
        )}
        {problems.length === 0 && (
          <>
            {drafts.some(({ isLikelyDuplicate }) => isLikelyDuplicate) && (
              <p className={cn('flex items-start gap-2 rounded-lg p-3 text-sm', warningColor)}>
                <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
                <span>
                  Un contrat « Peut-être déjà saisi » a au moins une date que vous avez déjà chez le
                  même employeur. Il n’est importé que si vous le cochez.
                </span>
              </p>
            )}
            <ul aria-label="Contrats à importer" className="divide-y">
              {drafts.map((draft) => (
                <DraftItem
                  key={draft.key}
                  draft={draft}
                  checked={isTicked(draft)}
                  disabled={isPending}
                  onCheckedChange={(checked) => {
                    setTicks(new Map(ticks).set(draft.key, checked));
                  }}
                />
              ))}
            </ul>
            {error && <FormError>{describeError(error)}</FormError>}
            <Button
              type="button"
              size="lg"
              className="justify-self-start"
              disabled={isPending || selected.length === 0}
              onClick={() => {
                onImport(selected);
              }}
            >
              <UploadIcon />
              {selected.length === 0
                ? 'Aucun contrat à importer'
                : `Importer ${plural(selected.length, 'contrat', 'contrats')} (${plural(dateCount, 'date', 'dates')})`}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

interface DraftItemProps {
  draft: ContractDraft;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}

function DraftItem({ draft, checked, disabled, onCheckedChange }: DraftItemProps) {
  const { employerName, isLikelyDuplicate, contract } = draft;
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <label className="flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0 accent-primary"
          checked={checked}
          disabled={disabled}
          onChange={(event) => {
            onCheckedChange(event.target.checked);
          }}
        />
        <span className="grid min-w-0 gap-1 text-sm">
          <span className="break-words">
            {formatPeriod(contract.startDate, contract.endDate)}
            {' · '}
            <span className="font-semibold">{employerName}</span>
            {contract.label !== '' && ` · ${contract.label}`}
          </span>
          <span className="text-muted-foreground">
            {plural(contract.entries.length, 'date', 'dates')} · {summarize(contract.entries)}
          </span>
          <span className="flex flex-wrap gap-1.5">
            {isLikelyDuplicate && (
              <Badge variant="secondary" className={warningColor}>
                <TriangleAlertIcon />
                Peut-être déjà saisi
              </Badge>
            )}
            <AnnexeBadge annexe={contract.annexe} />
            <Badge variant="outline">{statusLabels[contract.status]}</Badge>
          </span>
        </span>
      </label>
    </li>
  );
}
