import { EmailConfirmationCard } from '@/components/email-confirmation-card';
import { ProgressCards } from '@/components/progress-cards';
import { Page } from '@/layout/page';

export function HomePage() {
  return (
    <Page title="Accueil" showBrand>
      <div className="grid gap-6">
        <EmailConfirmationCard />
        <ProgressCards />
      </div>
    </Page>
  );
}
