import { annexeSchema, contractDateMax, contractDateMin, type Employer } from '@smi/schemas';
import { cn } from 'cn';
import { SearchIcon, SlidersHorizontalIcon } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { DateField } from '@/components/date-field';
import { SelectField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  filterParams,
  paymentFilterLabels,
  readFilterForm,
  shownStatuses,
  type ContractFilter,
} from '@/lib/contract-filter';
import { annexeLabels, contractsPath, statusLabels } from '@/lib/contracts';
import { useWideScreen } from '@/lib/media';

interface ContractFilterFormProps {
  employers: Employer[];
  /** Criteria shown at first. The fields then keep what is typed. */
  filter: ContractFilter;
  /** The same criteria, as the address of the page writes them. */
  params: URLSearchParams;
  onChange: (params: URLSearchParams) => void;
  /** Shown beside the search. */
  children?: ReactNode;
}

/** Criteria of the list of contracts, applied as soon as they change. */
export function ContractFilterForm({
  employers,
  filter,
  params,
  onChange,
  children,
}: ContractFilterFormProps) {
  const isWide = useWideScreen();
  const panelId = useId();
  // Only at first: removing the last criterion must not fold the fields being used.
  const [open, setOpen] = useState(() => hasFoldedCriterion(filter, isWide));
  const form = useRef<HTMLFormElement>(null);

  /** The lists do not tell the form about their changes, and give it their value a bit later. */
  const choose = (name: string, value: string) => {
    if (!form.current) return;
    const changed = readFilterForm(form.current);
    if (value === '') changed.delete(name);
    else changed.set(name, value);
    onChange(changed);
  };
  const select = (
    criterion: 'employerId' | 'annexe' | 'payment' | 'status',
    label: string,
    all: string,
    options: [string, string][],
    isInline = false,
  ) => (
    <SelectField
      label={label}
      name={filterParams[criterion]}
      onValueChange={(value) => {
        choose(filterParams[criterion], value);
      }}
      required={false}
      defaultValue={filter[criterion]}
      options={[['', all], ...options]}
      isInline={isInline}
    />
  );
  const lists = (
    <>
      {select(
        'annexe',
        'Annexe',
        'Toutes',
        annexeSchema.options.map((one) => [one, annexeLabels[one]]),
        isWide,
      )}
      {select('payment', 'Paiement', 'Tous', Object.entries(paymentFilterLabels), isWide)}
      {select(
        'status',
        'Statut',
        'Tous',
        shownStatuses.map((one) => [one, statusLabels[one]]),
        isWide,
      )}
    </>
  );
  const toggle = (
    <Button
      type="button"
      variant="outline"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={() => {
        setOpen(!open);
      }}
      className={cn(
        'h-11 border-input bg-card px-4 aria-expanded:bg-secondary',
        !isWide && 'rounded-full px-3.5',
      )}
    >
      <SlidersHorizontalIcon />
      {isWide ? 'Plus de filtres' : 'Filtres'}
    </Button>
  );
  return (
    <form
      ref={form}
      aria-label="Filtrer les contrats"
      className="grid gap-2.5"
      onChange={(event) => {
        onChange(readFilterForm(event.currentTarget));
      }}
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 md:min-w-60">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-3.25 left-3.5 size-4.5 text-muted-foreground"
          />
          <Input
            type="search"
            name={filterParams.text}
            aria-label="Employeur ou libellé"
            placeholder="Employeur ou libellé"
            autoComplete="off"
            defaultValue={filter.text}
            className="h-11 bg-card pl-10.5"
          />
        </div>
        {isWide && lists}
        {isWide && toggle}
        {children}
      </div>
      {!isWide && (
        <div className="flex flex-wrap gap-2">
          <Shortcuts filter={filter} params={params} />
          {toggle}
        </div>
      )}
      {/* The fields still belong to the form once they are hidden. */}
      <div id={panelId} hidden={!open}>
        <div className="grid gap-5 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
          {select(
            'employerId',
            'Employeur',
            'Tous',
            employers.map(({ id, name }) => [id, name]),
          )}
          {!isWide && lists}
          <DateField
            label="À partir du"
            name={filterParams.from}
            min={contractDateMin}
            max={contractDateMax}
            required={false}
            defaultValue={filter.from}
          />
          <DateField
            label="Jusqu’au"
            name={filterParams.to}
            min={contractDateMin}
            max={contractDateMax}
            required={false}
            defaultValue={filter.to}
          />
        </div>
      </div>
    </form>
  );
}

/** Tells whether a criterion would be applied without being seen anywhere. */
const hasFoldedCriterion = (
  { employerId, from, to, annexe, payment, status }: ContractFilter,
  isWide: boolean,
) =>
  [employerId, from, to].some((one) => one !== undefined) ||
  (!isWide &&
    (annexe !== undefined ||
      payment === 'paid' ||
      (status !== undefined && status !== 'pending') ||
      (payment !== undefined && status !== undefined)));

/** The usual criteria of a phone, one tap away. */
function Shortcuts({ filter, params }: Pick<ContractFilterFormProps, 'filter' | 'params'>) {
  const { payment, status } = filter;
  const shortcuts = [
    { label: 'Tous', isCurrent: payment === undefined && status === undefined },
    {
      label: 'À payer',
      name: filterParams.payment,
      value: 'late',
      isCurrent: payment === 'late' && status === undefined,
    },
    {
      label: 'À signer',
      name: filterParams.status,
      value: 'pending',
      isCurrent: status === 'pending' && payment === undefined,
    },
  ] as const;
  return shortcuts.map(({ label, isCurrent, ...rest }) => {
    const search = new URLSearchParams(params);
    search.delete(filterParams.payment);
    search.delete(filterParams.status);
    if ('name' in rest) search.set(rest.name, rest.value);
    return (
      <Link
        key={label}
        to={{ pathname: contractsPath, search: search.toString() }}
        replace
        preventScrollReset
        aria-current={isCurrent ? 'true' : undefined}
        className={cn(
          'flex h-11 items-center rounded-full border px-3.5 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
          isCurrent
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-input bg-card hover:bg-accent',
        )}
      >
        {label}
      </Link>
    );
  });
}
