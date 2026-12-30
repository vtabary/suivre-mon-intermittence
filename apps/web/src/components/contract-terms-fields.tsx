import type { Annexe } from '@smi/schemas';
import { ChoiceField, Field, SwitchField } from '@/components/form';
import { basisOf, type Terms } from '@/lib/contract-draft';

interface TermsFieldsProps {
  annexe: Annexe;
  terms: Terms;
  /** Tells whether the hours are needed. */
  isUsed?: boolean;
  onChange: (changes: Partial<Terms>) => void;
}

/** What is declared for a date, or for all of them. */
export function TermsFields({ annexe, terms, isUsed = true, onChange }: TermsFieldsProps) {
  return (
    <>
      {annexe === '10' && (
        <ChoiceField
          label="Déclaration"
          value={terms.basis}
          options={[
            ['day', 'Cachet de 12 h'],
            ['hours', 'Nombre d’heures'],
          ]}
          onValueChange={(basis) => {
            onChange({ basis: basis === 'day' ? 'day' : 'hours' });
          }}
        />
      )}
      {basisOf(annexe, terms) === 'hours' && (
        <Field
          label="Heures"
          required={isUsed}
          inputMode="decimal"
          autoComplete="off"
          value={terms.hours}
          hint="Celles déclarées par l’employeur, par exemple 7,5 pour 7 h 30."
          onChange={(event) => {
            onChange({ hours: event.target.value });
          }}
        />
      )}
      <Field
        label="Brut en euros (facultatif)"
        required={false}
        inputMode="decimal"
        autoComplete="off"
        value={terms.gross}
        hint="Pour une date, avant l’abattement pour frais professionnels."
        onChange={(event) => {
          onChange({ gross: event.target.value });
        }}
      />
      {annexe === '10' && (
        <SwitchField
          label="Répétition"
          hint="Plutôt qu’une représentation. Compte de la même façon, sans limite propre aux répétitions."
          checked={terms.rehearsal}
          onCheckedChange={(rehearsal) => {
            onChange({ rehearsal });
          }}
        />
      )}
    </>
  );
}
