import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Field, FormError, readField } from '@/components/form';
import { OidcButton } from '@/components/oidc-button';
import { Button } from '@/components/ui/button';
import { Loading } from '@/layout/loading';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { registrationPath, setSession, signIn, signInOptionsQuery } from '@/lib/session';

export function SignInPage() {
  const options = useQuery(signInOptionsQuery);
  const [passwordAsked, setPasswordAsked] = useState(false);

  // Without an answer, the password is the way to sign in that always exists.
  if (options.isPending) return <Loading />;
  const oidc = options.data?.oidc;
  const isPasswordHidden = options.data?.hidePasswordSignIn === true && !passwordAsked;

  return (
    <WelcomeLayout title="Connexion">
      <div className="grid gap-5">
        {!isPasswordHidden && (
          <PasswordForm canRegister={options.data?.openRegistration ?? false} />
        )}
        {oidc && (
          <OidcButton label={oidc.label} variant={isPasswordHidden ? 'default' : 'outline'} />
        )}
        {isPasswordHidden && (
          <Button
            variant="link"
            onClick={() => {
              setPasswordAsked(true);
            }}
          >
            Utiliser un mot de passe
          </Button>
        )}
      </div>
    </WelcomeLayout>
  );
}

function PasswordForm({ canRegister }: { canRegister: boolean }) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: signIn,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        mutate({ email: readField(form, 'email'), password: readField(form, 'password') });
      }}
    >
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="username" />
      <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" />
      {error && <FormError>{describeError(error)}</FormError>}
      <Button type="submit" size="lg" disabled={isPending}>
        Se connecter
      </Button>
      {canRegister && (
        <Button asChild variant="outline" size="lg">
          <Link to={registrationPath}>Créer un compte</Link>
        </Button>
      )}
      <p className="text-sm text-muted-foreground">
        Mot de passe oublié ? Demandez un lien de réinitialisation à l’administrateur.
      </p>
    </form>
  );
}
