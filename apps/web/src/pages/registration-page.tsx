import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCwIcon } from 'lucide-react';
import { Navigate } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { NewAccountForm } from '@/components/new-account-form';
import { Button } from '@/components/ui/button';
import { Loading } from '@/layout/loading';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { sessionQuery, setSession, signInOptionsQuery, signUp } from '@/lib/session';

const title = 'Créer un compte';

/** Sign-up without an invitation, when the administrator allows it. */
export function RegistrationPage() {
  const client = useQueryClient();
  const session = useQuery(sessionQuery);
  const options = useQuery(signInOptionsQuery);
  const { mutate, isPending, error } = useMutation({
    mutationFn: signUp,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });

  // Also covers the first launch, whose form is on the home page.
  const isSignedOut = session.data?.status === 'signed-out';
  if ((session.data && !isSignedOut) || options.data?.setupRequired)
    return <Navigate to="/" replace />;
  if (session.isPending || options.isPending) return <Loading />;

  const signInLink = (
    <ButtonLink variant="outline" size="lg" to="/">
      J’ai déjà un compte
    </ButtonLink>
  );
  // A failed refresh does not hide a form that may already be filled in.
  if (!options.data) {
    return (
      <WelcomeLayout title={title} description={describeError(options.error)}>
        <div className="grid gap-4">
          <Button size="lg" disabled={options.isFetching} onClick={() => void options.refetch()}>
            <RefreshCwIcon />
            Réessayer
          </Button>
          {signInLink}
        </div>
      </WelcomeLayout>
    );
  }
  if (!options.data.openRegistration) {
    return (
      <WelcomeLayout
        title={title}
        description="Les inscriptions sont fermées. Demandez un lien d’invitation à l’administrateur."
      >
        {signInLink}
      </WelcomeLayout>
    );
  }
  return (
    <WelcomeLayout title={title}>
      <div className="grid gap-4">
        <NewAccountForm isPending={isPending} error={error} onSubmit={mutate} />
        {signInLink}
      </div>
    </WelcomeLayout>
  );
}
