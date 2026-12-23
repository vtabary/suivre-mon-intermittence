import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  isThemePreference,
  setThemePreference,
  themePreferences,
  useThemePreference,
  type ThemePreference,
} from '@/lib/theme';

const labels: Record<ThemePreference, string> = {
  light: 'Clair',
  dark: 'Sombre',
  system: 'Comme l’appareil',
};

export function ThemePicker() {
  const preference = useThemePreference();
  return (
    <RadioGroup
      aria-label="Thème"
      className="gap-0"
      value={preference}
      onValueChange={(value) => {
        if (isThemePreference(value)) setThemePreference(value);
      }}
    >
      {themePreferences.map((value) => (
        <Label key={value} className="min-h-11 gap-3 font-normal">
          <RadioGroupItem value={value} />
          {labels[value]}
        </Label>
      ))}
    </RadioGroup>
  );
}
