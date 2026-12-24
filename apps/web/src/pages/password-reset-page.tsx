import type { SessionState } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { FormError } from '@/components/form';
import {
  NewPasswordFields,
  passwordMismatch,
  readNewPassword,
} from '@/components/new-password-fields';
import { Button } from '@/components/ui/button';
import { AlreadySignedIn } from '@/layout/already-signed-in';
import { LinkFailure } from '@/layout/link-failure';
import { Loading } from '@/layout/loading';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import { passwordResetCheckQuery, resetPassword } from '@/lib/password-resets';
import { sessionQuery, setSession } from '@/lib/session';

/** Opened from a password reset link, whose token is after the `#`. */
export function PasswordResetPage() {
  const token = useLocation().hash.slice(1);
  // Another link opened in the same tab starts again from an empty form.
  return <PasswordReset key={token} token={token} />;
}

function PasswordReset({ token }: { token: string }) {
  const client = useQueryClient();
  const session = useQuery(sessionQuery);
  const reset = useMutation({
    mutationFn: (password: string): Promise<SessionState> => resetPassword({ token, password }),
    onSuccess: (state) => {
      setSession(client, state);
    },
  });

  // The home page asks for the code of the second factor, if the account has one.
  if (reset.isSuccess) return <Navigate to="/" replace />;
  if (session.data?.status === 'signed-in') {
    return (
      <AlreadySignedIn
        email={session.data.account.email}
        purpose="choisir un nouveau mot de passe avec ce lien"
      />
    );
  }
  if (session.isPending) return <Loading />;
  return (
    <NewPasswordForm
      token={token}
      isPending={reset.isPending}
      error={reset.error}
      onSubmit={(password) => {
        reset.mutate(password);
      }}
    />
  );
}

interface NewPasswordFormProps {
  token: string;
  isPending: boolean;
  error: Error | null;
  onSubmit: (password: string) => void;
}

function NewPasswordForm({ token, isPending, error, onSubmit }: NewPasswordFormProps) {
  const check = useQuery(passwordResetCheckQuery(token));
  const [mismatch, setMismatch] = useState(false);

  // A failed refresh does not hide a form that may already be filled in.
  if (!check.data) {
    if (!check.isError) return <Loading />;
    return <LinkFailure title="Nouveau mot de passe" check={check} />;
  }
  const { email, expiresAt } = check.data;
  return (
    <WelcomeLayout
      title="Nouveau mot de passe"
      description={`Pour le compte ${email}. Vos autres appareils seront déconnectés. Ce lien ne sert qu’une fois et expire le ${formatDateTime(expiresAt)}.`}
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const password = readNewPassword(event.currentTarget);
          setMismatch(password === undefined);
          if (password !== undefined) onSubmit(password);
        }}
      >
        {/* Tells password managers which account to update. */}
        <input hidden readOnly autoComplete="username" value={email} />
        <NewPasswordFields label="Nouveau mot de passe" />
        {mismatch && <FormError>{passwordMismatch}</FormError>}
        {!mismatch && error && <FormError>{describeError(error)}</FormError>}
        <Button type="submit" size="lg" disabled={isPending}>
          Enregistrer et se connecter
        </Button>
      </form>
    </WelcomeLayout>
  );
}
