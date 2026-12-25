import {
  contractDateMax,
  contractDateMin,
  creditedPeriodKindSchema,
  creditedPeriodRequestSchema,
  type CreditedPeriod,
  type CreditedPeriodKind,
  type CreditedPeriodRequest,
} from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DateField } from '@/components/date-field';
import { Field, FormError, SelectField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import {
  createCreditedPeriod,
  creditedPeriodsQuery,
  periodKindHints,
  periodKindLabels,
  updateCreditedPeriod,
} from '@/lib/credited-periods';
import { formatDecimal, parseDecimal } from '@/lib/number';

/** Period as it is typed. */
interface PeriodDraft {
  /** Empty until it is chosen. */
  kind: CreditedPeriodKind | '';
  startDate: string;
  endDate: string;
  hours: string;
}

const emptyDraft: PeriodDraft = { kind: '', startDate: '', endDate: '', hours: '' };

interface CreditedPeriodFormProps {
  /** Period to change. Without it, the form creates one. */
  period?: CreditedPeriod;
  onSaved?: () => void;
  onCancel?: () => void;
}

export function CreditedPeriodForm({ period, onSaved, onCancel }: CreditedPeriodFormProps) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<PeriodDraft>(() =>
    period
      ? { ...period, hours: period.hours === null ? '' : formatDecimal(period.hours) }
      : emptyDraft,
  );
  const [problem, setProblem] = useState<string>();
  const { mutate, isPending, data, error } = useMutation({
    mutationFn: (body: CreditedPeriodRequest) =>
      period ? updateCreditedPeriod(period.id, body) : createCreditedPeriod(body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: creditedPeriodsQuery.queryKey });
      setDraft(emptyDraft);
      onSaved?.();
    },
  });
  const change = (changes: Partial<PeriodDraft>) => {
    setDraft({ ...draft, ...changes });
  };

  return (
    <form
      className="grid max-w-md gap-5"
      aria-label={period ? 'Modifier la période' : 'Ajouter une période'}
      onSubmit={(event) => {
        event.preventDefault();
        const request = creditedPeriodRequestSchema.safeParse({
          ...draft,
          hours: draft.kind === 'training' ? parseDecimal(draft.hours) : null,
        });
        const field = request.error?.issues[0]?.path[0];
        setProblem(
          request.success
            ? undefined
            : field === 'hours'
              ? 'Le nombre d’heures n’est pas valable. Écrivez par exemple 32,5, sans dépasser 24 heures par jour.'
              : field === 'endDate'
                ? 'La fin de la période doit suivre son début.'
                : 'Certaines informations sont incorrectes.',
        );
        if (request.success) mutate(request.data);
      }}
    >
      <SelectField
        label="Nature"
        placeholder="Choisir…"
        value={draft.kind}
        options={creditedPeriodKindSchema.options.map((kind) => [kind, periodKindLabels[kind]])}
        hint={draft.kind === '' ? undefined : periodKindHints[draft.kind]}
        onValueChange={(value) => {
          const kind = creditedPeriodKindSchema.safeParse(value).data;
          if (kind) change({ kind });
        }}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <DateField
          label="Premier jour"
          min={contractDateMin}
          max={contractDateMax}
          value={draft.startDate}
          onChange={(startDate) => {
            change({ startDate });
          }}
        />
        <DateField
          label="Dernier jour"
          min={draft.startDate || contractDateMin}
          max={contractDateMax}
          value={draft.endDate}
          onChange={(endDate) => {
            change({ endDate });
          }}
        />
      </div>
      {draft.kind === 'training' && (
        <Field
          label="Heures"
          inputMode="decimal"
          autoComplete="off"
          value={draft.hours}
          hint="Total de la formation, par exemple 32,5 pour 32 h 30."
          onChange={(event) => {
            change({ hours: event.target.value });
          }}
        />
      )}
      {problem !== undefined && <FormError>{problem}</FormError>}
      {problem === undefined && error && <FormError>{describeError(error)}</FormError>}
      {problem === undefined && data && !period && <p role="status">La période a été ajoutée.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          {period ? 'Enregistrer' : 'Ajouter'}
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
