import { useQuery } from '@tanstack/react-query';
import { UserPlusIcon } from 'lucide-react';
import { useState } from 'react';
import { CaptchaNotice } from '@/components/captcha-notice';
import { Field, FormError, readField } from '@/components/form';
import {
  NewPasswordFields,
  passwordMismatch,
  readNewPassword,
} from '@/components/new-password-fields';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { signInOptionsQuery } from '@/lib/session';

interface NewAccountFormProps {
  /** Address suggested at first. */
  defaultEmail?: string | undefined;
  isPending: boolean;
  error: Error | null;
  onSubmit: (account: { email: string; password: string }) => void;
}

/** Address and password of a new account. */
export function NewAccountForm({ defaultEmail, isPending, error, onSubmit }: NewAccountFormProps) {
  const [mismatch, setMismatch] = useState(false);
  const { data: options } = useQuery(signInOptionsQuery);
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
        defaultValue={defaultEmail}
        hint={
          options?.emailEnabled
            ? 'Elle sert à vous connecter et à retrouver l’accès à votre compte en cas d’oubli du mot de passe.'
            : 'Elle sert uniquement à vous connecter : aucun e-mail n’est envoyé.'
        }
      />
      <NewPasswordFields label="Mot de passe" />
      {mismatch && <FormError>{passwordMismatch}</FormError>}
      {!mismatch && error && <FormError>{describeError(error)}</FormError>}
      <CaptchaNotice />
      <Button type="submit" size="lg" disabled={isPending}>
        <UserPlusIcon />
        Créer le compte
      </Button>
    </form>
  );
}
