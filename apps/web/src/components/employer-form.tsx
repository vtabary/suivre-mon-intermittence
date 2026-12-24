import {
  employerNameMaxLength,
  siretSchema,
  type Employer,
  type EmployerRequest,
} from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Field, FormError, readField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { createEmployer, employersQuery, formatSiret, updateEmployer } from '@/lib/employers';

interface EmployerFormProps {
  /** Employer to change. Without it, the form creates one. */
  employer?: Employer;
  onSaved?: () => void;
  onCancel?: () => void;
}

export function EmployerForm({ employer, onSaved, onCancel }: EmployerFormProps) {
  const client = useQueryClient();
  const [invalidSiret, setInvalidSiret] = useState(false);
  const { mutate, isPending, data, error } = useMutation({
    mutationFn: (body: EmployerRequest) =>
      employer ? updateEmployer(employer.id, body) : createEmployer(body),
    onSuccess: () => client.invalidateQueries({ queryKey: employersQuery.queryKey }),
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
        mutate(
          { name: readField(form, 'name'), siret },
          {
            onSuccess: () => {
              form.reset();
              onSaved?.();
            },
          },
        );
      }}
    >
      <Field
        label="Nom"
        name="name"
        autoComplete="off"
        autoFocus={employer !== undefined}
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
      {!invalidSiret && data && !employer && (
        <p role="status" className="break-words">
          {data.name} a été ajouté.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          {employer ? 'Enregistrer' : 'Ajouter'}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" size="lg" onClick={onCancel}>
            Annuler
          </Button>
        )}
      </div>
    </form>
  );
}
