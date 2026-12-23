import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Field, FormError, readField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { setSession, signIn } from '@/lib/session';

export function SignInPage() {
  const client = useQueryClient();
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
      </form>
    </WelcomeLayout>
  );
}
