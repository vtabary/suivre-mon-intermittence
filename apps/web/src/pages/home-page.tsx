import { EmailConfirmationCard } from '@/components/email-confirmation-card';
import { ServerStatus } from '@/components/server-status';
import { Page } from '@/layout/page';

export function HomePage() {
  return (
    <Page title="Accueil">
      <div className="grid gap-6">
        <EmailConfirmationCard />
        <ServerStatus />
      </div>
    </Page>
  );
}
