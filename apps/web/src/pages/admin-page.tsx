import { InvitationsCard } from '@/components/invitations-card';
import { Page } from '@/layout/page';
import { useAccount } from '@/lib/session';
import { NotFoundPage } from '@/pages/not-found-page';

/** The server refuses the requests of other accounts: hiding the page is only a courtesy. */
export function AdminPage() {
  if (useAccount()?.role !== 'admin') return <NotFoundPage />;
  return (
    <Page title="Administration">
      <div className="grid gap-6">
        <InvitationsCard />
      </div>
    </Page>
  );
}
