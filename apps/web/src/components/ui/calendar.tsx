import { buttonVariants } from '@/components/ui/button';
import { cn } from 'cn';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import * as React from 'react';
import { DayPicker } from 'react-day-picker';
import { fr } from 'react-day-picker/locale/fr';

const navigationButton = cn(
  buttonVariants({ variant: 'ghost', size: 'icon-lg' }),
  'pointer-events-auto aria-disabled:opacity-50',
);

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
        dropdown_root:
          'relative rounded-md border border-input bg-card px-2 py-1.5 has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
        // Invisible above the text, to open the list of the device.
        dropdown: 'absolute inset-0 w-full cursor-pointer opacity-0',
        caption_label: 'flex items-center gap-1 text-sm font-medium [&>svg]:size-4',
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
          orientation === 'left' ? (
            <ChevronLeftIcon />
          ) : orientation === 'right' ? (
            <ChevronRightIcon />
          ) : (
            <ChevronDownIcon />
          ),
        ...components,
      }}
      {...props}
    />
  );
}

export { Calendar };
