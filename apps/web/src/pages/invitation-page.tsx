import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { FormError, readField } from '@/components/form';
import { passwordMismatch, readNewPassword } from '@/components/new-password-fields';
import { SignUpFields } from '@/components/sign-up-fields';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import { invitationCheckQuery } from '@/lib/invitations';
import { sessionQuery, setSession, signOut, signUp } from '@/lib/session';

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
    return <AlreadySignedIn email={session.data.account.email} />;
  }
  if (session.isPending) return <Loading />;
  return (
    <SignUpForm
      token={token}
      isPending={registration.isPending}
      error={registration.error}
      onSubmit={(email, password) => {
        registration.mutate({ token, email, password });
      }}
    />
  );
}

function Loading() {
  return (
    <p role="status" className="p-6 text-center text-muted-foreground">
      Chargement…
    </p>
  );
}

function AlreadySignedIn({ email }: { email: string }) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      setSession(client, { status: 'signed-out' });
    },
  });
  return (
    <WelcomeLayout
      title="Déjà connecté"
      description={`Cet appareil est connecté au compte ${email}. Déconnectez-le pour créer un autre compte avec cette invitation.`}
    >
      <div className="grid gap-4">
        {error && <FormError>{describeError(error)}</FormError>}
        <Button asChild size="lg">
          <Link to="/">Garder ce compte</Link>
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={() => {
            mutate();
          }}
        >
          Se déconnecter
        </Button>
      </div>
    </WelcomeLayout>
  );
}

interface SignUpFormProps {
  token: string;
  isPending: boolean;
  error: Error | null;
  onSubmit: (email: string, password: string) => void;
}

function SignUpForm({ token, isPending, error, onSubmit }: SignUpFormProps) {
  const invitation = useQuery(invitationCheckQuery(token));
  const [mismatch, setMismatch] = useState(false);

  // A failed refresh does not hide a form that may already be filled in.
  if (!invitation.data) {
    if (!invitation.isError) return <Loading />;
    return (
      <WelcomeLayout title="Invitation" description={describeError(invitation.error)}>
        <div className="grid gap-4">
          <Button
            size="lg"
            disabled={invitation.isFetching}
            onClick={() => void invitation.refetch()}
          >
            Réessayer
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/">J’ai déjà un compte</Link>
          </Button>
        </div>
      </WelcomeLayout>
    );
  }

  return (
    <WelcomeLayout
      title="Invitation"
      description={`Créez votre compte. Ce lien ne sert qu’une fois et expire le ${formatDateTime(invitation.data.expiresAt)}.`}
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const password = readNewPassword(form);
          setMismatch(password === undefined);
          if (password !== undefined) onSubmit(readField(form, 'email'), password);
        }}
      >
        <SignUpFields />
        {mismatch && <FormError>{passwordMismatch}</FormError>}
        {!mismatch && error && <FormError>{describeError(error)}</FormError>}
        <Button type="submit" size="lg" disabled={isPending}>
          Créer le compte
        </Button>
      </form>
    </WelcomeLayout>
  );
}
