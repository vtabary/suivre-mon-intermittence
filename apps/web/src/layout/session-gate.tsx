import { mustConfirmEmail } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { RefreshCwIcon } from 'lucide-react';
import { useLocation } from 'react-router';
import { AppLayout } from '@/layout/app-layout';
import { Loading } from '@/layout/loading';
import { PublicLayout } from '@/layout/public-layout';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { Button } from '@/components/ui/button';
import { legalNoticePath } from '@/lib/legal-notice';
import { sessionQuery, signInOptionsQuery } from '@/lib/session';
import { SignInPage } from '@/pages/sign-in-page';
import { TwoFactorPage } from '@/pages/two-factor-page';
import { UnconfirmedPage } from '@/pages/unconfirmed-page';

/**
 * Shows the application once signed in, and once the address is confirmed if the instance sends
 * e-mails. The address of the page is kept, to open the one asked for. The legal notice is the only
 * page that also opens before that.
 */
export function SessionGate() {
  const { data, isError, isFetching, refetch } = useQuery(sessionQuery);
  const { pathname } = useLocation();
  const isLegalNotice = pathname.replace(/\/+$/, '') === legalNoticePath;
  const mayWait = data?.status === 'signed-in' && mustConfirmEmail(data.account);
  const options = useQuery({ ...signInOptionsQuery, enabled: mayWait });

  // A failed refresh does not hide a page already displayed.
  if (data?.status === 'signed-in') {
    if (mayWait && options.isPending) return <Loading />;
    if (mayWait && options.data?.emailEnabled) {
      return isLegalNotice ? <PublicLayout /> : <UnconfirmedPage account={data.account} />;
    }
    return <AppLayout key={data.account.id} />;
  }
  if (isLegalNotice && (data || isError)) return <PublicLayout />;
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
