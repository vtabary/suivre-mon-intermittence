import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, useLocation } from 'react-router';
import { NewAccountForm } from '@/components/new-account-form';
import { OidcButton } from '@/components/oidc-button';
import { AlreadySignedIn } from '@/layout/already-signed-in';
import { LinkFailure } from '@/layout/link-failure';
import { Loading } from '@/layout/loading';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { formatDateTime } from '@/lib/date';
import { invitationCheckQuery } from '@/lib/invitations';
import { sessionQuery, setSession, signInOptionsQuery, signUp } from '@/lib/session';

/** Opened from an invitation link, whose token is after the `#`. */
export function InvitationPage() {
  const token = useLocation().hash.slice(1);
  // Another link opened in the same tab starts again from an empty form.
  return <Invitation key={token} token={token} />;
}

function Invitation({ token }: { token: string }) {
  const client = useQueryClient();
  const session = useQuery(sessionQuery);
  const registration = useMutation({
    mutationFn: signUp,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });

  if (session.data?.status === 'signed-in') {
    if (registration.isSuccess) return <Navigate to="/" replace />;
    return (
      <AlreadySignedIn
        email={session.data.account.email}
        purpose="créer un autre compte avec cette invitation"
      />
    );
  }
  if (session.isPending) return <Loading />;
  return (
    <SignUpForm
      token={token}
      isPending={registration.isPending}
      error={registration.error}
      onSubmit={(account) => {
        registration.mutate({ token, ...account });
      }}
    />
  );
}

interface SignUpFormProps {
  token: string;
  isPending: boolean;
  error: Error | null;
  onSubmit: (account: { email: string; password: string }) => void;
}

function SignUpForm({ token, ...form }: SignUpFormProps) {
  const invitation = useQuery(invitationCheckQuery(token));
  const options = useQuery(signInOptionsQuery);

  // A failed refresh does not hide a form that may already be filled in.
  if (!invitation.data) {
    if (!invitation.isError) return <Loading />;
    return <LinkFailure title="Invitation" check={invitation} />;
  }
  // Without an answer, the form is still a way to create the account.
  if (options.isPending) return <Loading />;
  const oidc = options.data?.oidc;
  const isPasswordHidden = options.data?.hidePasswordSignIn === true;
  return (
    <WelcomeLayout
      title="Invitation"
      description={`Créez votre compte. Ce lien ne sert qu’une fois et expire le ${formatDateTime(invitation.data.expiresAt)}.`}
    >
      <div className="grid gap-5">
        {!isPasswordHidden && <NewAccountForm {...form} />}
        {oidc && (
          <OidcButton
            label={oidc.label}
            invitationToken={token}
            variant={isPasswordHidden ? 'default' : 'outline'}
          />
        )}
      </div>
    </WelcomeLayout>
  );
}
