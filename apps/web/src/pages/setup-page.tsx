import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Field, FormError, readField } from '@/components/form';
import {
  NewPasswordFields,
  passwordMismatch,
  readNewPassword,
} from '@/components/new-password-fields';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { setSession, setUp } from '@/lib/session';

/** First launch: creates the account of the administrator. */
export function SetupPage() {
  const client = useQueryClient();
  const [mismatch, setMismatch] = useState(false);
  const { mutate, isPending, error } = useMutation({
    mutationFn: setUp,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });

  return (
    <WelcomeLayout
      title="Bienvenue"
      description="Créez le premier compte. Il administrera cette installation."
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const password = readNewPassword(form);
          setMismatch(password === undefined);
          if (password !== undefined) mutate({ email: readField(form, 'email'), password });
        }}
      >
        <Field
          label="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="username"
          hint="Elle sert uniquement à vous connecter : aucun e-mail n’est envoyé."
        />
        <NewPasswordFields label="Mot de passe" />
        {mismatch && <FormError>{passwordMismatch}</FormError>}
        {!mismatch && error && <FormError>{describeError(error)}</FormError>}
        <Button type="submit" size="lg" disabled={isPending}>
          Créer le compte
        </Button>
      </form>
    </WelcomeLayout>
  );
}
