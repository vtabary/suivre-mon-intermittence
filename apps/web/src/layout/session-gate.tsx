import { useQuery } from '@tanstack/react-query';
import { RefreshCwIcon } from 'lucide-react';
import { useLocation } from 'react-router';
import { AppLayout } from '@/layout/app-layout';
import { Loading } from '@/layout/loading';
import { PublicLayout } from '@/layout/public-layout';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { Button } from '@/components/ui/button';
import { legalNoticePath } from '@/lib/legal-notice';
import { sessionQuery } from '@/lib/session';
import { SignInPage } from '@/pages/sign-in-page';
import { TwoFactorPage } from '@/pages/two-factor-page';

/**
 * Shows the application once signed in. The address is kept, to open the page asked for. The legal
 * notice is the only page that also opens without a session.
 */
export function SessionGate() {
  const { data, isError, isFetching, refetch } = useQuery(sessionQuery);
  const { pathname } = useLocation();

  // A failed refresh does not hide a page already displayed.
  if (data?.status === 'signed-in') return <AppLayout key={data.account.id} />;
  if (pathname.replace(/\/+$/, '') === legalNoticePath && (data || isError))
    return <PublicLayout />;
  if (data?.status === 'signed-out') return <SignInPage accountDeleted={data.accountDeleted} />;
  if (data?.status === 'two-factor-required') return <TwoFactorPage />;
  if (isError) {
    return (
      <WelcomeLayout
        title="Serveur injoignable"
        description="Le serveur ne répond pas correctement. Vérifiez qu’il est lancé et que vous êtes sur son réseau."
      >
        <Button size="lg" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCwIcon />
          Réessayer
        </Button>
      </WelcomeLayout>
    );
  }
  return <Loading />;
}
