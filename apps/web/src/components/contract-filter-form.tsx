import { annexeSchema, contractDateMax, contractDateMin, type Employer } from '@smi/schemas';
import { useRef, useState } from 'react';
import { DateField } from '@/components/date-field';
import { Field, SelectField } from '@/components/form';
import {
  filterParams,
  isFiltering,
  readFilterForm,
  shownStatuses,
  type ContractFilter,
} from '@/lib/contract-filter';
import { annexeLabels, statusLabels } from '@/lib/contracts';

interface ContractFilterFormProps {
  employers: Employer[];
  /** Criteria shown at first. The fields then keep what is typed. */
  filter: ContractFilter;
  onChange: (params: URLSearchParams) => void;
}

/** Criteria of the list of contracts, applied as soon as they change. */
export function ContractFilterForm({ employers, filter, onChange }: ContractFilterFormProps) {
  // Only at first: removing the last criterion must not fold the fields being used.
  const [open] = useState(() => isFiltering(filter));
  const form = useRef<HTMLFormElement>(null);

  /** The lists do not tell the form about their changes, and give it their value a bit later. */
  const choose = (name: string, value: string) => {
    if (!form.current) return;
    const params = readFilterForm(form.current);
    if (value === '') params.delete(name);
    else params.set(name, value);
    onChange(params);
  };
  return (
    <form
      ref={form}
      aria-label="Filtrer les contrats"
      onChange={(event) => {
        onChange(readFilterForm(event.currentTarget));
      }}
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      {/* Folded at first, to leave the screen of a phone to the list. */}
      <details open={open}>
        <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">
          Filtrer
        </summary>
        <div className="grid gap-5 pt-2 sm:grid-cols-2">
          <SelectField
            label="Employeur"
            name={filterParams.employerId}
            onValueChange={(value) => {
              choose(filterParams.employerId, value);
            }}
            required={false}
            defaultValue={filter.employerId}
            options={[
              ['', 'Tous'],
              ...employers.map(({ id, name }): [string, string] => [id, name]),
            ]}
          />
          <Field
            label="Libellé"
            name={filterParams.label}
            required={false}
            autoComplete="off"
            defaultValue={filter.label}
            hint="Une partie du libellé suffit."
          />
          <SelectField
            label="Annexe"
            name={filterParams.annexe}
            onValueChange={(value) => {
              choose(filterParams.annexe, value);
            }}
            required={false}
            defaultValue={filter.annexe}
            options={[
              ['', 'Toutes'],
              ...annexeSchema.options.map((one): [string, string] => [one, annexeLabels[one]]),
            ]}
          />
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
          <SelectField
            label="Statut"
            name={filterParams.status}
            onValueChange={(value) => {
              choose(filterParams.status, value);
            }}
            required={false}
            defaultValue={filter.status}
            options={[
              ['', 'Tous'],
              ...shownStatuses.map((one): [string, string] => [one, statusLabels[one]]),
            ]}
          />
        </div>
      </details>
    </form>
  );
}
