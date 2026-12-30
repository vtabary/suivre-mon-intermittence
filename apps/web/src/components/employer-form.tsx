import {
  employerNameMaxLength,
  siretSchema,
  type Employer,
  type EmployerRequest,
} from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PlusIcon, SaveIcon } from 'lucide-react';
import { useState } from 'react';
import { Field, FormError, readField } from '@/components/form';
import type { Close } from '@/components/form-drawer';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { createEmployer, employersQuery, formatSiret, updateEmployer } from '@/lib/employers';

interface EmployerFormProps {
  /** Employer to change. Without it, the form creates one. */
  employer?: Employer;
  /** Receives the employer once it is saved. */
  onSaved?: (employer: Employer) => void;
  onClose: Close;
}

export function EmployerForm({ employer, onSaved, onClose }: EmployerFormProps) {
  const client = useQueryClient();
  const [invalidSiret, setInvalidSiret] = useState(false);
  const { mutate, isPending, error } = useMutation({
    mutationFn: (body: EmployerRequest) =>
      employer ? updateEmployer(employer.id, body) : createEmployer(body),
    onSuccess: async (saved) => {
      await client.invalidateQueries({ queryKey: employersQuery.queryKey });
      onSaved?.(saved);
      await onClose();
    },
  });

  return (
    <form
      className="grid max-w-md gap-5"
      aria-label={employer ? `Modifier ${employer.name}` : 'Ajouter un employeur'}
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const typed = readField(form, 'siret').trim();
        const siret = typed === '' ? null : siretSchema.safeParse(typed).data;
        setInvalidSiret(siret === undefined);
        if (siret === undefined) return;
        mutate({ name: readField(form, 'name'), siret });
      }}
    >
      <Field
        label="Nom"
        name="name"
        autoComplete="off"
        autoFocus
        maxLength={employerNameMaxLength}
        defaultValue={employer?.name}
      />
      <Field
        label="SIRET (facultatif)"
        name="siret"
        required={false}
        autoComplete="off"
        inputMode="numeric"
        defaultValue={employer?.siret ? formatSiret(employer.siret) : ''}
        aria-invalid={invalidSiret}
        hint="14 chiffres, indiqués sur les bulletins de paie."
      />
      {invalidSiret && (
        <FormError>Ce numéro SIRET n’est pas valide. Vérifiez ses 14 chiffres.</FormError>
      )}
      {!invalidSiret && error && <FormError>{describeError(error)}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          {employer ? <SaveIcon /> : <PlusIcon />}
          {employer ? 'Enregistrer' : 'Ajouter'}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => void onClose()}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
