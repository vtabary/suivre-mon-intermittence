import { useQuery } from '@tanstack/react-query';
import { ArrowLeftIcon } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { ApiError, describeError } from '@/lib/api';
import { sessionQuery, settingsPath } from '@/lib/session';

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
      {data?.status === 'signed-in' ? (
        <ButtonLink size="lg" to={settingsPath}>
          <ArrowLeftIcon />
          Revenir aux réglages
        </ButtonLink>
      ) : (
        <ButtonLink size="lg" to="/">
          <ArrowLeftIcon />
          Revenir à la connexion
        </ButtonLink>
      )}
    </WelcomeLayout>
  );
}
