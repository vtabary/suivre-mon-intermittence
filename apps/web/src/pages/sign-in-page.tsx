import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Field, FormError, readField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { registrationPath, setSession, signIn, signInOptionsQuery } from '@/lib/session';

export function SignInPage() {
  const client = useQueryClient();
  const options = useQuery(signInOptionsQuery);
  const { mutate, isPending, error } = useMutation({
    mutationFn: signIn,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });

  return (
    <WelcomeLayout title="Connexion">
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          mutate({ email: readField(form, 'email'), password: readField(form, 'password') });
        }}
      >
        <Field label="Adresse e-mail" name="email" type="email" autoComplete="username" />
        <Field
          label="Mot de passe"
          name="password"
          type="password"
          autoComplete="current-password"
        />
        {error && <FormError>{describeError(error)}</FormError>}
        <Button type="submit" size="lg" disabled={isPending}>
          Se connecter
        </Button>
        {options.data?.openRegistration && (
          <Button asChild variant="outline" size="lg">
            <Link to={registrationPath}>Créer un compte</Link>
          </Button>
        )}
        <p className="text-sm text-muted-foreground">
          Mot de passe oublié ? Demandez un lien de réinitialisation à l’administrateur.
        </p>
      </form>
    </WelcomeLayout>
  );
}
