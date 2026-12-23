import { ServerStatus } from '@/components/server-status';
import { Page } from '@/layout/page';

export function HomePage() {
  return (
    <Page title="Accueil">
      <ServerStatus />
    </Page>
  );
}
