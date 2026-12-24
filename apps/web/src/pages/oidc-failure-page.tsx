import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { ApiError, describeError } from '@/lib/api';
import { sessionQuery } from '@/lib/session';

/** Opened by the server when the exchange with the provider fails. The reason is in the address. */
export function OidcFailurePage() {
  const [parameters] = useSearchParams();
  const { data } = useQuery(sessionQuery);
  const description = describeError(
    new ApiError(parameters.get('error') ?? ''),
    'La connexion avec le fournisseur d’identité a échoué. Si cela se reproduit, prévenez l’administrateur.',
  );
  return (
    <WelcomeLayout title="Connexion impossible" description={description}>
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
