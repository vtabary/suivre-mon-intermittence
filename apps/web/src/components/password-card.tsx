import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRoundIcon } from 'lucide-react';
import { useState } from 'react';
import { Field, FormError, readField } from '@/components/form';
import {
  NewPasswordFields,
  passwordMismatch,
  readNewPassword,
} from '@/components/new-password-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { changePassword, openSessionsQuery, signInMethodsQuery } from '@/lib/account';
import { describeError } from '@/lib/api';
import { sessionQuery } from '@/lib/session';

export function PasswordCard() {
  const client = useQueryClient();
  const { data: session } = useQuery(sessionQuery);
  const { data: methods } = useQuery(signInMethodsQuery);
  const [mismatch, setMismatch] = useState(false);
  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationFn: changePassword,
    onSuccess: () => client.invalidateQueries({ queryKey: openSessionsQuery.queryKey }),
  });

  // The account only signs in with the identity provider.
  if (methods?.password === false) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Mot de passe</h2>
        </CardTitle>
        <CardDescription>Le changer déconnecte vos autres appareils.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid max-w-md gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const newPassword = readNewPassword(form);
            setMismatch(newPassword === undefined);
            if (newPassword === undefined) return;
            const currentPassword = readField(form, 'currentPassword');
            mutate(
              { currentPassword, newPassword },
              {
                onSuccess: () => {
                  form.reset();
                },
              },
            );
          }}
        >
          {/* Tells password managers which account to update. */}
          <input
            hidden
            readOnly
            autoComplete="username"
            value={session?.status === 'signed-in' ? session.account.email : ''}
          />
          <Field
            label="Mot de passe actuel"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
          />
          <NewPasswordFields label="Nouveau mot de passe" />
          {mismatch && <FormError>{passwordMismatch}</FormError>}
          {!mismatch && error && <FormError>{describeError(error)}</FormError>}
          {!mismatch && isSuccess && <p role="status">Mot de passe changé.</p>}
          <Button type="submit" size="lg" disabled={isPending} className="justify-self-start">
            <KeyRoundIcon />
            Changer le mot de passe
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
