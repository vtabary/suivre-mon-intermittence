import { Outlet } from 'react-router';
import { AccountsCard } from '@/components/accounts-card';
import { CaptchaCard } from '@/components/captcha-card';
import { EmailStatusCard } from '@/components/email-status-card';
import { InvitationsCard } from '@/components/invitations-card';
import { LegalNoticeCard } from '@/components/legal-notice-card';
import { OidcStatusCard } from '@/components/oidc-status-card';
import { RegistrationCard } from '@/components/registration-card';
import { ServerStatus } from '@/components/server-status';
import { Page } from '@/layout/page';
import { useAccount } from '@/lib/session';
import { NotFoundPage } from '@/pages/not-found-page';

/** The server refuses the requests of other accounts: hiding the page is only a courtesy. */
export function AdminPage() {
  if (useAccount()?.role !== 'admin') return <NotFoundPage />;
  return (
    <Page title="Administration">
      <div className="grid gap-6">
        <ServerStatus />
        <RegistrationCard />
        <CaptchaCard />
        <InvitationsCard />
        <AccountsCard />
        <EmailStatusCard />
        <OidcStatusCard />
        <LegalNoticeCard />
      </div>
      <Outlet />
    </Page>
  );
}
