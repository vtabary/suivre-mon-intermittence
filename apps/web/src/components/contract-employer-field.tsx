import type { Contract, Employer } from '@smi/schemas';
import { ChevronDownIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useResolvedPath } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { ChoiceField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { contractEmployerPath } from '@/lib/contracts';
import { sortByUse } from '@/lib/employers';

/** Employers that are shown at first, then each time that more of them are asked for. */
const firstCount = 5;
const nextCount = 10;

interface EmployerFieldProps {
  employers: Employer[];
  /** All the contracts, to show the most used employers first. */
  contracts: Contract[];
  value: string;
  onChange: (id: string) => void;
}

export function EmployerField({ employers, contracts, value, onChange }: EmployerFieldProps) {
  const [count, setCount] = useState(firstCount);
  const { search } = useLocation();
  const { pathname } = useResolvedPath(contractEmployerPath);
  const sorted = sortByUse(employers, contracts);
  // The chosen one always stays visible.
  const shown = sorted.filter(({ id }, index) => index < count || id === value);
  const hiddenCount = sorted.length - shown.length;
  return (
    <ChoiceField
      label="Employeur"
      value={value}
      hint={
        employers.length > firstCount
          ? 'Les plus utilisés dans vos contrats sont affichés en premier.'
          : undefined
      }
      options={shown.map(({ id, name }) => [id, name])}
      onValueChange={onChange}
    >
      {hiddenCount > 0 && (
        <Button
          type="button"
          variant="outline"
          className={buttonClass}
          onClick={() => {
            setCount(count + nextCount);
          }}
        >
          <ChevronDownIcon />
          {hiddenCount > nextCount
            ? `Afficher les ${String(nextCount)} suivants`
            : hiddenCount > 1
              ? `Afficher les ${String(hiddenCount)} autres`
              : 'Afficher le dernier'}
        </Button>
      )}
      <ButtonLink
        variant="outline"
        className={buttonClass}
        to={{ pathname, search }}
        preventScrollReset
      >
        <PlusIcon />
        Ajouter un employeur
      </ButtonLink>
    </ChoiceField>
  );
}

const buttonClass =
  'h-11 border-dashed border-input bg-transparent px-3.5 text-[0.9375rem] shadow-none';
