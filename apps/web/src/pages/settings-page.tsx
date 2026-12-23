import { ThemePicker } from '@/components/theme-picker';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';

export function SettingsPage() {
  return (
    <Page title="Réglages">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Thème</h2>
          </CardTitle>
          <CardDescription>Ce choix ne concerne que cet appareil.</CardDescription>
        </CardHeader>
        <CardContent>
          <ThemePicker />
        </CardContent>
      </Card>
    </Page>
  );
}
