import { anniversaryOf } from '@smi/rules';
import {
  contractDateMax,
  contractDateMin,
  entitlementRequestSchema,
  paidLeaveWaitingMaxDays,
  salaryWaitingMaxDays,
  type Entitlement,
  type EntitlementRequest,
} from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PencilIcon, PlusIcon, SaveIcon } from 'lucide-react';
import { useState } from 'react';
import { DateField } from '@/components/date-field';
import { Field, FormError, SelectField } from '@/components/form';
import { Hint } from '@/components/hint';
import type { Close } from '@/components/form-drawer';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { annexeLabels } from '@/lib/contracts';
import { formatPeriod, today } from '@/lib/date';
import { createEntitlement, entitlementsQuery, updateEntitlement } from '@/lib/entitlements';
import { formatDecimal, parseDecimal } from '@/lib/number';

/** Rights as they are typed. */
interface EntitlementDraft {
  /** Empty until it is chosen. */
  annexe: string;
  contractEndDate: string;
  anniversaryDate: string;
  allowance: string;
  paidLeave: string;
  salary: string;
}

const emptyDraft: EntitlementDraft = {
  annexe: '',
  contractEndDate: '',
  anniversaryDate: '',
  allowance: '',
  paidLeave: '',
  salary: '',
};

const toDraft = ({
  dailyAllowanceCents,
  paidLeaveWaitingDays,
  salaryWaitingDays,
  ...entitlement
}: Entitlement): EntitlementDraft => ({
  ...entitlement,
  allowance: dailyAllowanceCents === null ? '' : formatDecimal(dailyAllowanceCents / 100),
  paidLeave: paidLeaveWaitingDays?.toString() ?? '',
  salary: salaryWaitingDays?.toString() ?? '',
});

/** Reads an optional number. What is not one is refused afterwards. */
const readNumber = (text: string) => (text.trim() === '' ? null : parseDecimal(text));

const problems: Partial<Record<PropertyKey, string>> = {
  dailyAllowanceCents: 'L’allocation journalière n’est pas valable. Écrivez par exemple 52,43.',
  anniversaryDate: 'La date anniversaire doit suivre la fin de contrat.',
  paidLeaveWaitingDays: `La franchise congés payés est un nombre entier de jours, ${String(paidLeaveWaitingMaxDays)} au plus.`,
  salaryWaitingDays: `La franchise salaires est un nombre entier de jours, ${String(salaryWaitingMaxDays)} au plus.`,
};

const usualAnniversary = (contractEndDate: string) =>
  contractEndDate === '' ? '' : anniversaryOf(contractEndDate);

interface EntitlementFormProps {
  /** Rights to change. Without them, the form adds some. */
  entitlement?: Entitlement;
  onClose: Close;
}

export function EntitlementForm({ entitlement, onClose }: EntitlementFormProps) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(() => (entitlement ? toDraft(entitlement) : emptyDraft));
  // The anniversary is deduced from the end of the contract, unless the notification differs.
  const [hasOwnAnniversary, setHasOwnAnniversary] = useState(
    () =>
      entitlement !== undefined &&
      entitlement.anniversaryDate !== usualAnniversary(entitlement.contractEndDate),
  );
  const [problem, setProblem] = useState<string>();
  const { mutate, isPending, error } = useMutation({
    mutationFn: (body: EntitlementRequest) =>
      entitlement ? updateEntitlement(entitlement.id, body) : createEntitlement(body),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: entitlementsQuery.queryKey });
      await onClose();
    },
  });
  const change = (changes: Partial<EntitlementDraft>) => {
    setDraft({ ...draft, ...changes });
  };

  return (
    <form
      className="grid max-w-md gap-5"
      aria-label={entitlement ? 'Modifier le droit' : 'Ajouter un droit'}
      onSubmit={(event) => {
        event.preventDefault();
        const { allowance, paidLeave, salary, ...values } = draft;
        const euros = readNumber(allowance);
        const request = entitlementRequestSchema.safeParse({
          ...values,
          dailyAllowanceCents: euros === null ? null : Math.round(euros * 100),
          paidLeaveWaitingDays: readNumber(paidLeave),
          salaryWaitingDays: readNumber(salary),
        });
        const field = request.error?.issues[0]?.path[0];
        setProblem(
          request.success
            ? undefined
            : (problems[field ?? ''] ?? 'Certaines informations sont incorrectes.'),
        );
        if (request.success) mutate(request.data);
      }}
    >
      <SelectField
        label="Annexe"
        placeholder="Choisir…"
        value={draft.annexe}
        options={(['10', '8'] as const).map((annexe) => [annexe, annexeLabels[annexe]])}
        onValueChange={(annexe) => {
          change({ annexe });
        }}
      />
      <DateField
        label="Fin de contrat retenue"
        hint="Dernier jour du contrat qui a ouvert le droit, indiqué par France Travail."
        min={contractDateMin}
        max={today()}
        value={draft.contractEndDate}
        onChange={(contractEndDate) => {
          change({
            contractEndDate,
            ...(!hasOwnAnniversary && { anniversaryDate: usualAnniversary(contractEndDate) }),
          });
        }}
      />
      {hasOwnAnniversary ? (
        <DateField
          label="Date anniversaire"
          hint="Dernier jour du droit, indiqué par France Travail."
          autoFocus={!entitlement}
          min={draft.contractEndDate || contractDateMin}
          max={contractDateMax}
          value={draft.anniversaryDate}
          onChange={(anniversaryDate) => {
            change({ anniversaryDate });
          }}
        />
      ) : (
        draft.anniversaryDate !== '' && (
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status">
                Date anniversaire : {formatPeriod(draft.anniversaryDate, draft.anniversaryDate)}
              </p>
              <Button
                type="button"
                variant="outline"
                size="lg"
                aria-label="Modifier la date anniversaire"
                onClick={() => {
                  setHasOwnAnniversary(true);
                }}
              >
                <PencilIcon />
                Modifier
              </Button>
            </div>
            <Hint>
              Un an après la fin de contrat. À modifier si votre notification en donne une autre,
              par exemple après une clause de rattrapage.
            </Hint>
          </div>
        )
      )}
      <Field
        label="Allocation journalière brute, en euros (facultatif)"
        inputMode="decimal"
        autoComplete="off"
        required={false}
        value={draft.allowance}
        hint="Montant de votre notification, par exemple 52,43."
        onChange={(event) => {
          change({ allowance: event.target.value });
        }}
      />
      <Field
        label="Franchise congés payés, en jours (facultatif)"
        inputMode="numeric"
        autoComplete="off"
        required={false}
        value={draft.paidLeave}
        hint={`Total de votre notification, ${String(paidLeaveWaitingMaxDays)} jours au plus. 0 s’il n’y en a pas.`}
        onChange={(event) => {
          change({ paidLeave: event.target.value });
        }}
      />
      <Field
        label="Franchise salaires, en jours (facultatif)"
        inputMode="numeric"
        autoComplete="off"
        required={false}
        value={draft.salary}
        hint="Total de votre notification, et non le nombre de jours par mois. 0 s’il n’y en a pas."
        onChange={(event) => {
          change({ salary: event.target.value });
        }}
      />
      {problem !== undefined && <FormError>{problem}</FormError>}
      {problem === undefined && error && <FormError>{describeError(error)}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          {entitlement ? <SaveIcon /> : <PlusIcon />}
          {entitlement ? 'Enregistrer' : 'Ajouter'}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => void onClose()}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
