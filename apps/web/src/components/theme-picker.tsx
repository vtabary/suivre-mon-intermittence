import { Radio } from '@base-ui/react/radio';
import { MonitorIcon, MoonIcon, SunIcon, type LucideIcon } from 'lucide-react';
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu';
import { RadioGroup } from '@/components/ui/radio-group';
import {
  isThemePreference,
  setThemePreference,
  themePreferences,
  useSystemDark,
  useThemePreference,
  type ThemePreference,
} from '@/lib/theme';

const options: Record<ThemePreference, { label: string; icon: LucideIcon }> = {
  light: { label: 'Clair', icon: SunIcon },
  dark: { label: 'Sombre', icon: MoonIcon },
  system: { label: 'Système', icon: MonitorIcon },
};

const groupClass = 'grid grid-cols-3 gap-1 rounded-lg bg-secondary p-1';
const optionClass =
  'flex min-h-12 cursor-default items-center justify-center gap-1.5 rounded-md px-1 text-sm font-medium outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring data-checked:bg-primary data-checked:text-primary-foreground [&_svg]:size-4.5 [&_svg]:shrink-0';

function choose(value: unknown): void {
  if (isThemePreference(value)) setThemePreference(value);
}

/** Choice of the theme in a page. */
export function ThemePicker() {
  return (
    <div className="grid max-w-md gap-2">
      <RadioGroup
        aria-label="Apparence"
        className={groupClass}
        value={useThemePreference()}
        onValueChange={choose}
      >
        {themePreferences.map((value) => (
          <Radio.Root key={value} value={value} className={optionClass}>
            <OptionContent value={value} />
          </Radio.Root>
        ))}
      </RadioGroup>
      <ThemeNote />
    </div>
  );
}

/** Same choice in the menu of the account. */
export function ThemeMenuGroup() {
  return (
    <div className="grid gap-2 px-2">
      <p aria-hidden="true" className="text-sm font-semibold">
        Apparence
      </p>
      <DropdownMenuRadioGroup
        aria-label="Apparence"
        className={groupClass}
        value={useThemePreference()}
        onValueChange={choose}
      >
        {themePreferences.map((value) => (
          <DropdownMenuRadioItem
            key={value}
            value={value}
            className={`${optionClass} min-h-15 flex-col gap-1 data-highlighted:ring-2 data-highlighted:ring-ring`}
          >
            <OptionContent value={value} />
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
      <ThemeNote />
    </div>
  );
}

function OptionContent({ value }: { value: ThemePreference }) {
  const { label, icon: Icon } = options[value];
  return (
    <>
      <Icon aria-hidden="true" />
      {label}
    </>
  );
}

function ThemeNote() {
  const preference = useThemePreference();
  const isDark = useSystemDark();
  return (
    <p role="status" className="text-[0.8125rem] text-muted-foreground">
      {preference === 'system'
        ? `Suit votre appareil, en mode ${isDark ? 'sombre' : 'clair'} actuellement.`
        : 'Choisissez Système pour suivre votre appareil.'}
    </p>
  );
}
