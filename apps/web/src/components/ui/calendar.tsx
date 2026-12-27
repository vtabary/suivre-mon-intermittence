import { buttonVariants } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from 'cn';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import * as React from 'react';
import { DayPicker, type DropdownProps } from 'react-day-picker';
import { fr } from 'react-day-picker/locale/fr';

const navigationButton = cn(
  buttonVariants({ variant: 'ghost', size: 'icon-lg' }),
  'pointer-events-auto aria-disabled:opacity-50',
);

/** List of the months, or of the years. */
function CalendarDropdown({
  options = [],
  value,
  onChange,
  disabled,
  'aria-label': label,
}: DropdownProps) {
  return (
    <Select
      value={String(value)}
      items={options.map((option) => ({ value: String(option.value), label: option.label }))}
      disabled={disabled}
      onValueChange={(chosen) => {
        if (chosen === null) return;
        // The calendar only reads the value of the event that it expects from a native list.
        onChange?.({ target: { value: chosen } } as React.ChangeEvent<HTMLSelectElement>);
      }}
    >
      <SelectTrigger aria-label={label} className="px-2 text-sm font-medium">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={String(option.value)} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** One month of days to choose from, as wide as what contains it. */
function Calendar({ classNames, components, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={fr}
      captionLayout="dropdown"
      classNames={{
        months: 'relative',
        month: 'grid gap-2',
        // Leaves the lists of months and years, which it covers, within reach.
        nav: 'pointer-events-none absolute inset-x-0 top-0 flex justify-between',
        button_previous: navigationButton,
        button_next: navigationButton,
        month_caption: 'flex h-10 items-center justify-center',
        dropdowns: 'flex gap-2',
        month_grid: 'w-full table-fixed border-collapse',
        weekday: 'h-8 text-xs font-normal text-muted-foreground',
        day: 'p-0.5 text-center',
        day_button: cn(
          buttonVariants({ variant: 'ghost' }),
          'relative h-10 w-full p-0 font-normal',
        ),
        today: '[&>button]:font-bold [&>button]:underline [&>button]:underline-offset-4',
        selected:
          '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary/90 [&>button]:hover:text-primary-foreground',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? <ChevronLeftIcon /> : <ChevronRightIcon />,
        Dropdown: CalendarDropdown,
        ...components,
      }}
      {...props}
    />
  );
}

export { Calendar };
