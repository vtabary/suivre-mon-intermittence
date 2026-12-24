import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Field, FormError, readField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { ApiError, describeError } from '@/lib/api';
import { setSession, signOut } from '@/lib/session';
import { enterTwoFactorCode } from '@/lib/two-factor';

/** Asks for the code of an account whose password was right. */
export function TwoFactorPage() {
  const client = useQueryClient();
  const [kind, setKind] = useState<'app' | 'backup'>('app');
  const entry = useMutation({
    mutationFn: enterTwoFactorCode,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });
  const abandon = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      setSession(client, { status: 'signed-out' });
    },
  });
  const error = entry.error ?? abandon.error;
  const isPending = entry.isPending || abandon.isPending;
  const hasExpired =
    error instanceof ApiError &&
    ['INVALID_TWO_FACTOR_COOKIE', 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE'].includes(error.code);

  return (
    <WelcomeLayout
      title="Double authentification"
      description={
        kind === 'app'
          ? 'Saisissez le code affiché par votre application d’authentification.'
          : 'Saisissez un de vos codes de secours. Il ne pourra plus servir ensuite.'
      }
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          entry.mutate({ kind, code: readField(event.currentTarget, 'code') });
        }}
      >
        {kind === 'app' ? (
          <Field
            key="app"
            label="Code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            autoFocus
          />
        ) : (
          <Field
            key="backup"
            label="Code de secours"
            name="code"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={50}
            autoFocus
          />
        )}
        {error && <FormError>{describeError(error)}</FormError>}
        {!hasExpired && (
          <>
            <Button type="submit" size="lg" disabled={isPending}>
              Continuer
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isPending}
              onClick={() => {
                entry.reset();
                setKind(kind === 'app' ? 'backup' : 'app');
              }}
            >
              {kind === 'app' ? 'Utiliser un code de secours' : 'Utiliser l’application'}
            </Button>
          </>
        )}
        <Button
          type="button"
          variant={hasExpired ? 'default' : 'ghost'}
          size="lg"
          disabled={isPending}
          onClick={() => {
            abandon.mutate();
          }}
        >
          Revenir à la connexion
        </Button>
        <p className="text-sm text-muted-foreground">
          Vous n’avez plus ni l’application ni vos codes ? Demandez à l’administrateur de
          réinitialiser votre double authentification.
        </p>
      </form>
    </WelcomeLayout>
  );
}
