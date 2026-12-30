import type { Employer } from '@smi/schemas';
import { cn } from 'cn';
import { SelectField } from '@/components/form';
import type { PaymentState } from '@/lib/payments';

/** Lists of contracts, with what each one holds. */
const paymentTabs: { state: PaymentState; label: string; hint: string }[] = [
  {
    state: 'late',
    label: 'À payer',
    hint: 'Contrats passés qui ne sont pas encore payés, les plus anciens d’abord.',
  },
  {
    state: 'upcoming',
    label: 'À venir',
    hint: 'Contrats en cours ou à venir. Un contrat peut être payé avant d’être terminé.',
  },
  { state: 'paid', label: 'Payés', hint: 'Contrats déjà payés, les plus récents d’abord.' },
];

interface PaymentFilterProps {
  state: PaymentState;
  /** Number of contracts in each list. */
  counts: Record<PaymentState, number>;
  onStateChange: (state: PaymentState) => void;
  employers: Employer[];
  /** Empty for all of them. */
  employerId: string;
  onEmployerChange: (employerId: string) => void;
}

/** Choice of the list of contracts, and of the employer. */
export function PaymentFilter({
  state,
  counts,
  onStateChange,
  employers,
  employerId,
  onEmployerChange,
}: PaymentFilterProps) {
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap justify-between gap-2.5">
        <div role="group" aria-label="Paiement" className="flex flex-wrap gap-2">
          {paymentTabs.map((tab) => (
            <button
              key={tab.state}
              type="button"
              aria-pressed={tab.state === state}
              className={cn(
                'h-11 rounded-full border px-3.5 text-[0.9375rem] font-medium whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring max-[359px]:px-2.5 max-[359px]:text-sm',
                tab.state === state
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input bg-card hover:bg-accent',
              )}
              onClick={() => {
                onStateChange(tab.state);
              }}
            >
              {tab.label} {counts[tab.state]}
            </button>
          ))}
        </div>
        <div className="max-w-full min-w-0 sm:max-w-80">
          <SelectField
            label="Employeur"
            isInline
            required={false}
            value={employerId}
            options={[
              ['', 'Tous'],
              ...employers.map(({ id, name }): [string, string] => [id, name]),
            ]}
            onValueChange={onEmployerChange}
          />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {paymentTabs.find((tab) => tab.state === state)?.hint}
      </p>
    </div>
  );
}
