import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { DeletionButton } from '@/components/deletion-button';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiError, describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import { addPasskey, canUsePasskeys, deletePasskey, passkeysQuery } from '@/lib/passkeys';
import { signInOptionsQuery } from '@/lib/session';

/** Passkeys of the account. Hidden where the browser would refuse them. */
export function PasskeysCard() {
  const { data: options } = useQuery(signInOptionsQuery);
  return canUsePasskeys(options) && <Passkeys />;
}

async function remove(id: string): Promise<void> {
  try {
    await deletePasskey(id);
  } catch (error) {
    // Removed from another device in the meantime: the result is the one expected.
    if (!(error instanceof ApiError && error.code === 'PASSKEY_NOT_FOUND')) throw error;
  }
}

function Passkeys() {
  const client = useQueryClient();
  const passkeys = useQuery(passkeysQuery);
  const refresh = () => client.invalidateQueries({ queryKey: passkeysQuery.queryKey });
  const addition = useMutation({ mutationFn: addPasskey, onSettled: refresh });
  const error = addition.error ?? passkeys.error;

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
                <DeletionButton
                  label={`Supprimer la passkey ajoutée depuis ${name}`}
                  shortLabel="Supprimer"
                  description="Elle ne permettra plus de se connecter à ce compte."
                  onDelete={() => remove(id)}
                  onDeleted={refresh}
                />
              </li>
            ))}
          </ul>
        )}
        {error && <FormError>{describeError(error)}</FormError>}
        <Button
          variant="outline"
          size="lg"
          disabled={addition.isPending}
          onClick={() => {
            addition.mutate();
          }}
        >
          <PlusIcon />
          Ajouter une passkey
        </Button>
      </CardContent>
    </Card>
  );
}
