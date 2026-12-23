import { useState } from 'react';
import { Field, FormError, readField } from '@/components/form';
import {
  NewPasswordFields,
  passwordMismatch,
  readNewPassword,
} from '@/components/new-password-fields';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';

interface NewAccountFormProps {
  isPending: boolean;
  error: Error | null;
  onSubmit: (account: { email: string; password: string }) => void;
}

/** Address and password of a new account. */
export function NewAccountForm({ isPending, error, onSubmit }: NewAccountFormProps) {
  const [mismatch, setMismatch] = useState(false);
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const password = readNewPassword(form);
        setMismatch(password === undefined);
        if (password !== undefined) onSubmit({ email: readField(form, 'email'), password });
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
  );
}
