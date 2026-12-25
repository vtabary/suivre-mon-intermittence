import { cn } from 'cn';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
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
  ...props
}: SelectFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const emptyLabel = options.find(([one]) => one === '')?.[1];
  return (
    // The browser gives the focus to a hidden list when a choice is missing: the button shows it.
    <div className="relative grid gap-2 [&:has(select:focus)>button]:border-ring [&:has(select:focus)>button]:ring-[3px] [&:has(select:focus)>button]:ring-ring/50">
      <Label htmlFor={id}>{label}</Label>
      <Select
        required={required}
        {...(value === undefined ? { defaultValue } : { value })}
        {...props}
      >
        <SelectTrigger
          id={id}
          aria-describedby={hint && hintId}
          className={cn(
            'h-11 w-full',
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
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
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
        className="gap-0"
        {...props}
      >
        {options.map(([value, text]) => (
          <Label key={value} className="min-h-11 gap-3 font-normal">
            <RadioGroupItem value={value} />
            {text}
          </Label>
        ))}
      </RadioGroup>
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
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
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div className="grid gap-1">
        <Label htmlFor={id}>{label}</Label>
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      </div>
      <Switch id={id} aria-describedby={`${id}-hint`} {...props} />
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm font-medium text-destructive">
      {children}
    </p>
  );
}

/** Reads a text field of a submitted form. */
export function readField(form: HTMLFormElement, name: string): string {
  const value = new FormData(form).get(name);
  return typeof value === 'string' ? value : '';
}
