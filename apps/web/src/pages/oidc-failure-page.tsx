import { errorCodes } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { ApiError, describeError } from '@/lib/api';
import { sessionQuery } from '@/lib/session';

/** Opened by the server when the exchange with the provider fails. The reason is after the `#`. */
export function OidcFailurePage() {
  const reason = useLocation().hash.slice(1);
  const { data } = useQuery(sessionQuery);
  const code = errorCodes.find((known) => known === reason) ?? 'oidc_failed';
  return (
    <WelcomeLayout title="Connexion impossible" description={describeError(new ApiError(code))}>
      <Button asChild size="lg">
        {data?.status === 'signed-in' ? (
          <Link to="/reglages">Revenir aux réglages</Link>
        ) : (
          <Link to="/">Revenir à la connexion</Link>
        )}
      </Button>
    </WelcomeLayout>
  );
}
