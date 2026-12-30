import { cn } from 'cn';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { Hint } from '@/components/hint';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';

interface FieldProps extends Omit<ComponentProps<typeof Input>, 'id'> {
  label: string;
  hint?: string;
}

/** Text field with its label, required by default. */
export function Field({ label, hint, ...props }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} required className="h-11" aria-describedby={hint && hintId} {...props} />
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </div>
  );
}

interface TextFieldProps extends Omit<ComponentProps<typeof Textarea>, 'id'> {
  label: string;
  hint?: string;
}

/** Text of several lines, optional by default. */
export function TextField({ label, hint, ...props }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} aria-describedby={hint && hintId} {...props} />
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </div>
  );
}

interface SelectFieldProps {
  label: string;
  /** An empty value stands for the absence of choice, such as "Tous". */
  options: [value: string, label: string][];
  /** Gives the value to the form under this name. */
  name?: string;
  /** Without it, the field keeps its own value. */
  value?: string;
  defaultValue?: string | undefined;
  onValueChange?: (value: string) => void;
  hint?: string | undefined;
  required?: boolean;
  /** Shown while nothing is chosen, when no option has an empty value. */
  placeholder?: string;
  /** Puts the label inside the field, beside the choice. */
  isInline?: boolean;
}

/** Choice in a list, required by default. */
export function SelectField({
  label,
  options,
  defaultValue = '',
  required = true,
  placeholder,
  value,
  hint,
  onValueChange,
  name,
  isInline = false,
  ...props
}: SelectFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const emptyLabel = options.find(([one]) => one === '')?.[1];
  return (
    // Holds the hidden field where the browser reports a missing choice.
    <div
      className={cn(
        'relative',
        isInline
          ? 'flex h-11 items-center rounded-md border border-input bg-card pl-3 shadow-xs'
          : 'grid gap-2',
      )}
    >
      <Select
        required={required}
        // Without a name, a missing choice would be reported in a corner of the screen.
        name={name ?? id}
        items={options.map(([one, text]) => ({ value: one, label: text }))}
        onValueChange={(chosen) => {
          onValueChange?.(chosen ?? '');
        }}
        {...(value === undefined ? { defaultValue } : { value })}
        {...props}
      >
        <SelectLabel className={cn(isInline && 'font-normal text-muted-foreground')}>
          {label}
        </SelectLabel>
        <SelectTrigger
          aria-describedby={hint && hintId}
          className={cn(
            isInline
              ? 'h-full border-0 bg-transparent pl-2 font-medium shadow-none dark:bg-transparent'
              : 'h-11 w-full',
            emptyLabel === undefined && 'data-placeholder:text-muted-foreground',
          )}
        >
          <SelectValue placeholder={emptyLabel ?? placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map(([one, text]) => (
            <SelectItem key={one} value={one}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </div>
  );
}

interface RadioFieldProps {
  label: string;
  name: string;
  options: [value: string, label: string][];
  defaultValue: string;
  hint?: ReactNode;
}

/** Choice between a few values. */
export function RadioField({ label, options, hint, ...props }: RadioFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="grid gap-1">
      <p id={id} className="text-sm leading-none font-medium">
        {label}
      </p>
      <RadioGroup
        aria-labelledby={id}
        aria-describedby={hint ? hintId : undefined}
        className="relative gap-0"
        {...props}
      >
        {options.map(([value, text]) => (
          <Label key={value} className="min-h-11 gap-3 font-normal">
            <RadioGroupItem value={value} />
            {text}
          </Label>
        ))}
      </RadioGroup>
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </div>
  );
}

interface ChoiceFieldProps {
  label: string;
  options: readonly (readonly [value: string, label: string])[];
  /** Empty while nothing is chosen. */
  value: string;
  onValueChange: (value: string) => void;
  hint?: string | undefined;
  /** Shown after the options. */
  children?: ReactNode;
}

/** Choice between a few values that are all visible, each on a button of its own. */
export function ChoiceField({
  label,
  options,
  value,
  onValueChange,
  hint,
  children,
}: ChoiceFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="grid gap-2">
      <p id={id} className="text-sm leading-none font-medium">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        <RadioGroup
          aria-labelledby={id}
          aria-describedby={hint && hintId}
          className="contents"
          value={value}
          onValueChange={(chosen) => {
            onValueChange(String(chosen));
          }}
        >
          {options.map(([one, text]) => (
            <Label
              key={one}
              className="relative min-h-11 min-w-0 cursor-pointer rounded-md border border-input bg-card px-3.5 py-2 text-[0.9375rem] leading-tight break-words hover:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring has-data-checked:border-primary has-data-checked:bg-primary has-data-checked:text-primary-foreground"
            >
              {/* The whole button shows the choice. */}
              <RadioGroupItem value={one} className="pointer-events-none absolute opacity-0" />
              {text}
            </Label>
          ))}
        </RadioGroup>
        {children}
      </div>
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </div>
  );
}

interface SwitchFieldProps extends Omit<ComponentProps<typeof Switch>, 'id'> {
  label: string;
  hint: string;
}

export function SwitchField({ label, hint, ...props }: SwitchFieldProps) {
  const id = useId();
  return (
    <div className="relative flex min-h-11 items-center justify-between gap-4">
      <div className="grid gap-1">
        <Label htmlFor={id}>{label}</Label>
        <Hint id={`${id}-hint`}>{hint}</Hint>
      </div>
      <Switch id={id} aria-describedby={`${id}-hint`} {...props} />
    </div>
  );
}

export function FormError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-sm font-medium text-destructive">
      {children}
    </p>
  );
}

/** Reads a text field of a submitted form. */
export function readField(form: HTMLFormElement, name: string): string {
  const value = new FormData(form).get(name);
  return typeof value === 'string' ? value : '';
}
