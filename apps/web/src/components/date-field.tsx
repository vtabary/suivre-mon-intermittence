import { cn } from 'cn';
import { CalendarIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { FormError } from '@/components/form';
import { Hint } from '@/components/hint';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { completeTypedDate, readTypedDate, toCivilDate, toLocalDate, writeDate } from '@/lib/date';

interface DateFieldProps {
  label: string;
  hint?: string;
  /** Gives the civil date to the form under this name. */
  name?: string;
  /** Civil date, or an empty text. Without it, the field keeps its own value. */
  value?: string;
  defaultValue?: string | undefined;
  /** Receives an empty text while the date is incomplete. */
  onChange?: (date: string) => void;
  /** Bounds, both included. */
  min: string;
  max: string;
  required?: boolean;
  autoFocus?: boolean;
  autoComplete?: string;
  /** Puts the label beside the field. */
  isInline?: boolean;
}

/** Date to type, or to choose in the calendar of the application. Required by default. */
export function DateField({
  label,
  hint,
  name,
  value,
  defaultValue = '',
  onChange,
  min,
  max,
  required = true,
  autoFocus,
  autoComplete = 'off',
  isInline = false,
}: DateFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const problemId = `${id}-problem`;
  const input = useRef<HTMLInputElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(() => writeDate(value ?? defaultValue));
  // What is typed stays as it is, until the form gives another date.
  const text = value === undefined || readTypedDate(typed) === value ? typed : writeDate(value);
  const date = readTypedDate(text);

  const problem =
    text === ''
      ? ''
      : date === ''
        ? 'Écrivez la date sous la forme jj/mm/aaaa, par exemple 01/06/2026.'
        : date < min
          ? `La date doit être le ${writeDate(min)} ou après.`
          : date > max
            ? `La date doit être le ${writeDate(max)} ou avant.`
            : '';
  // An incomplete date is probably still being typed: it is only reported on submission.
  const isOutOfBounds = date !== '' && problem !== '';
  useEffect(() => {
    input.current?.setCustomValidity(problem);
  }, [problem]);

  /** Same as typing the date, so that the form is told about the change too. */
  const choose = (day: Date) => {
    if (input.current) {
      // React ignores the event when the value is set in the usual way.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        input.current,
        writeDate(toCivilDate(day)),
      );
      input.current.dispatchEvent(new Event('input', { bubbles: true }));
    }
    setOpen(false);
  };

  return (
    // Keeps its height when the field beside it shows a problem.
    <div
      className={cn(
        'grid content-start gap-2',
        isInline &&
          'grid-cols-[auto_minmax(0,11rem)] items-center justify-between gap-x-4 *:nth-[n+3]:col-span-2',
      )}
    >
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          ref={input}
          id={id}
          className="h-11 pr-12"
          inputMode="numeric"
          placeholder="jj/mm/aaaa"
          required={required}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          aria-invalid={isOutOfBounds || undefined}
          aria-describedby={
            [isOutOfBounds && problemId, hint && hintId].filter(Boolean).join(' ') || undefined
          }
          value={text}
          onChange={({ target }) => {
            // Completing the text moves the cursor to its end: not while its middle is corrected.
            const isAtEnd = target.selectionStart === target.value.length;
            const changed = isAtEnd ? completeTypedDate(target.value) : target.value;
            setTyped(changed);
            // The form reads its fields just after this event, before the next render.
            if (hidden.current) hidden.current.value = readTypedDate(changed);
            onChange?.(readTypedDate(changed));
          }}
        />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                className="absolute top-0.5 right-0.5"
                aria-label={`Ouvrir le calendrier : ${label}`}
              />
            }
          >
            <CalendarIcon />
          </PopoverTrigger>
          <PopoverContent align="end" aria-label={`Calendrier : ${label}`}>
            <Calendar
              mode="single"
              required
              autoFocus
              fixedWeeks
              selected={date === '' ? undefined : toLocalDate(date)}
              onSelect={choose}
              startMonth={toLocalDate(min)}
              endMonth={toLocalDate(max)}
              defaultMonth={date === '' ? new Date() : toLocalDate(date)}
              disabled={(day) => toCivilDate(day) < min || toCivilDate(day) > max}
            />
          </PopoverContent>
        </Popover>
      </div>
      {name !== undefined && <input ref={hidden} type="hidden" name={name} value={date} />}
      {isOutOfBounds && <FormError id={problemId}>{problem}</FormError>}
      {hint && <Hint id={hintId}>{hint}</Hint>}
    </div>
  );
}
