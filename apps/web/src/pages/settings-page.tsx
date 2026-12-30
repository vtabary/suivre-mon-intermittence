import { Outlet } from 'react-router';
import { AccountDeletionCard } from '@/components/account-deletion-card';
import { EmailCard } from '@/components/email-card';
import { EmailConfirmationCard } from '@/components/email-confirmation-card';
import { OidcLinkCard } from '@/components/oidc-link-card';
import { PasskeysCard } from '@/components/passkeys-card';
import { PasswordCard } from '@/components/password-card';
import { ProfileCard } from '@/components/profile-card';
import { SessionsCard } from '@/components/sessions-card';
import { ThemePicker } from '@/components/theme-picker';
import { TwoFactorCard } from '@/components/two-factor-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';

export function SettingsPage() {
  return (
    <Page title="Réglages">
      <div className="grid gap-6">
        <EmailConfirmationCard />
        <ProfileCard />
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Apparence</h2>
            </CardTitle>
            <CardDescription>Ce choix ne concerne que cet appareil.</CardDescription>
          </CardHeader>
          <CardContent>
            <ThemePicker />
          </CardContent>
        </Card>
        <EmailCard />
        <PasswordCard />
        <TwoFactorCard />
        <PasskeysCard />
        <OidcLinkCard />
        <SessionsCard />
        <AccountDeletionCard />
      </div>
      <Outlet />
    </Page>
  );
}
