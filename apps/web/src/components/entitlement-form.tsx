import { GENERAL_MONTH_DAYS } from '@smi/rules';
import {
  contractDateMax,
  contractDateMin,
  paidLeaveWaitingMaxDays,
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
import { formatPeriod, today } from '@/lib/date';
import {
  emptyDraft,
  problems,
  readDraft,
  readGeneralEnd,
  toDraft,
  usualAnniversary,
  type EntitlementDraft,
} from '@/lib/entitlement-draft';
import {
  createEntitlement,
  entitlementsQuery,
  rightsLabels,
  updateEntitlement,
} from '@/lib/entitlements';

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
      entitlement.annexe !== 'general' &&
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
  const isGeneral = draft.annexe === 'general';
  const generalEnd = isGeneral ? readGeneralEnd(draft) : undefined;

  return (
    <form
      className="grid max-w-md gap-5"
      aria-label={entitlement ? 'Modifier le droit' : 'Ajouter un droit'}
      onSubmit={(event) => {
        event.preventDefault();
        const request = readDraft(draft);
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
        label="Type de droit"
        placeholder="Choisir…"
        value={draft.annexe}
        options={(['10', '8', 'general'] as const).map((annexe) => [annexe, rightsLabels[annexe]])}
        onValueChange={(annexe) => {
          const wasGeneral = isGeneral;
          const isNowGeneral = annexe === 'general';
          // The end of the rights means something else: it is deduced again.
          if (wasGeneral !== isNowGeneral) setHasOwnAnniversary(false);
          change({
            annexe,
            ...(wasGeneral !== isNowGeneral && {
              anniversaryDate: isNowGeneral ? '' : usualAnniversary(draft.contractEndDate),
            }),
          });
        }}
      />
      {isGeneral && (
        <Hint>
          Pour savoir quand demander le droit d’option, c’est-à-dire renoncer à ce droit pour un
          droit d’annexe 8 ou 10.
        </Hint>
      )}
      <DateField
        label="Fin de contrat retenue"
        hint="Dernier jour du contrat qui a ouvert le droit, indiqué par France Travail."
        min={contractDateMin}
        max={today()}
        value={draft.contractEndDate}
        onChange={(contractEndDate) => {
          change({
            contractEndDate,
            ...(!hasOwnAnniversary &&
              !isGeneral && { anniversaryDate: usualAnniversary(contractEndDate) }),
          });
        }}
      />
      {isGeneral ? null : hasOwnAnniversary ? (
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
      {isGeneral ? (
        <>
          <Field
            label="Jours d’indemnisation restants"
            inputMode="numeric"
            autoComplete="off"
            value={draft.remaining}
            hint="Nombre affiché sur votre espace France Travail. À mettre à jour de temps en temps."
            onChange={(event) => {
              change({ remaining: event.target.value });
            }}
          />
          <DateField
            label="À la date du"
            hint="Date affichée à côté du nombre de jours restants."
            min={draft.contractEndDate || contractDateMin}
            max={contractDateMax}
            value={draft.remainingOn}
            onChange={(remainingOn) => {
              change({ remainingOn });
            }}
          />
          {generalEnd !== undefined && (
            <div className="grid gap-2">
              <p role="status">
                Fin de droits au plus tôt : {formatPeriod(generalEnd, generalEnd)}
              </p>
              <Hint>
                Un mois complet compte {GENERAL_MONTH_DAYS} jours, quelle que soit sa longueur. Les
                jours non indemnisés, par exemple quand vous travaillez, repoussent cette date.
              </Hint>
            </div>
          )}
        </>
      ) : (
        <>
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
        </>
      )}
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
