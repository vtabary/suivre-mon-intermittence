import { buttonVariants } from '@/components/ui/button';
import { cn } from 'cn';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import * as React from 'react';
import { DayPicker } from 'react-day-picker';
import { fr } from 'react-day-picker/locale/fr';

const navigationButton = cn(
  buttonVariants({ variant: 'ghost', size: 'icon-lg' }),
  'aria-disabled:opacity-50',
);

/** One month of days to choose from, as wide as what contains it. */
function Calendar({ classNames, components, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={fr}
      classNames={{
        months: 'relative',
        month: 'grid gap-2',
        nav: 'absolute inset-x-0 top-0 flex justify-between',
        button_previous: navigationButton,
        button_next: navigationButton,
        month_caption: 'flex h-10 items-center justify-center',
        caption_label: 'text-sm font-medium',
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
        ...components,
      }}
      {...props}
    />
  );
}

export { Calendar };
