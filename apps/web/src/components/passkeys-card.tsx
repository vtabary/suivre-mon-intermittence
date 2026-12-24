import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FormError } from '@/components/form';
import { PasswordPrompt } from '@/components/password-prompt';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { signInMethodsQuery } from '@/lib/account';
import { ApiError, describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import {
  addPasskey,
  canUsePasskeys,
  deletePasskey,
  describePasskeyError,
  passkeysQuery,
} from '@/lib/passkeys';
import { signInOptionsQuery } from '@/lib/session';

/** Passkeys of the account. Hidden where the browser would refuse them. */
export function PasskeysCard() {
  const { data: options } = useQuery(signInOptionsQuery);
  const { data: methods } = useQuery(signInMethodsQuery);
  if (!methods || !canUsePasskeys(options)) return null;
  return <Passkeys hasPassword={methods.password} />;
}

function Passkeys({ hasPassword }: { hasPassword: boolean }) {
  const client = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const passkeys = useQuery(passkeysQuery);
  const refresh = () => client.invalidateQueries({ queryKey: passkeysQuery.queryKey });
  const addition = useMutation({
    mutationFn: addPasskey,
    onSuccess: () => {
      setIsAdding(false);
    },
    onSettled: refresh,
  });
  const removal = useMutation({
    mutationFn: async (id: string) => {
      try {
        await deletePasskey(id);
      } catch (error) {
        // Removed from another device in the meantime: the result is the one expected.
        if (!(error instanceof ApiError && error.code === 'not_found')) throw error;
      }
    },
    onSettled: refresh,
  });
  const error = removal.error ?? passkeys.error;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Passkeys</h2>
        </CardTitle>
        <CardDescription>
          Une passkey vous connecte sans mot de passe ni code, avec l’empreinte, le visage ou le
          code de votre appareil, ou avec une clé de sécurité.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid justify-items-start gap-4">
        {passkeys.data && passkeys.data.length > 0 && (
          <ul aria-label="Passkeys" className="w-full divide-y">
            {passkeys.data.map(({ id, name, createdAt }) => (
              <li key={id} className="flex min-h-16 items-center justify-between gap-4 py-2">
                <div>
                  <p className="font-medium">Ajoutée depuis {name}</p>
                  <p className="text-sm text-muted-foreground">Le {formatDateTime(createdAt)}</p>
                </div>
                <Button
                  variant="outline"
                  size="lg"
                  aria-label={`Supprimer la passkey ajoutée depuis ${name}`}
                  disabled={removal.isPending}
                  onClick={() => {
                    removal.mutate(id);
                  }}
                >
                  Supprimer
                </Button>
              </li>
            ))}
          </ul>
        )}
        {error && <FormError>{describeError(error)}</FormError>}
        {isAdding ? (
          <PasswordPrompt
            action="Créer la passkey"
            hasPassword={hasPassword}
            isPending={addition.isPending}
            error={addition.error && describePasskeyError(addition.error)}
            onSubmit={(password) => {
              addition.mutate(hasPassword ? { password } : {});
            }}
            onCancel={() => {
              setIsAdding(false);
            }}
          />
        ) : (
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              addition.reset();
              setIsAdding(true);
            }}
          >
            Ajouter une passkey
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
