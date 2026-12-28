import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRoundIcon, ShieldOffIcon, UserCheckIcon, UserXIcon } from 'lucide-react';
import { ActionsMenu } from '@/components/actions-menu';
import { CopyField } from '@/components/copy-field';
import { FormError } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { managedAccountsQuery, resetSecondFactors, setDisabled } from '@/lib/administration';
import { describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import { createPasswordReset, passwordResetLink } from '@/lib/password-resets';

/** Accounts of the instance, without any of their data. */
export function AccountsCard() {
  const client = useQueryClient();
  const accounts = useQuery(managedAccountsQuery);
  const refresh = () => client.invalidateQueries({ queryKey: managedAccountsQuery.queryKey });
  const reset = useMutation({ mutationFn: createPasswordReset, onSettled: refresh });
  const update = useMutation({
    mutationFn: setDisabled,
    onSuccess: (_, { id }) => {
      // Disabling the account cancelled its link.
      if (reset.variables === id) reset.reset();
    },
    onSettled: refresh,
  });
  const removal = useMutation({ mutationFn: resetSecondFactors, onSettled: refresh });
  const isPending = reset.isPending || update.isPending || removal.isPending;
  const error = reset.error ?? update.error ?? removal.error ?? accounts.error;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Comptes</h2>
        </CardTitle>
        <CardDescription>
          Désactiver un compte le déconnecte de tous ses appareils et conserve ses données.
          Réinitialiser la double authentification d’une personne qui a perdu son appareil supprime
          aussi ses passkeys et la déconnecte partout : son mot de passe suffit alors.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {error && <FormError>{describeError(error)}</FormError>}
        <ul aria-label="Comptes" className="divide-y">
          {accounts.data?.map(({ id, email, role, disabled, hasSecondFactor, createdAt }) => (
            <li key={id} className="grid gap-3 py-4">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div className="min-w-0">
                  <p className="font-medium break-all">{email}</p>
                  <p className="text-sm text-muted-foreground">
                    Créé le {formatDateTime(createdAt)}
                  </p>
                </div>
                {role === 'admin' ? (
                  <Badge variant="secondary">Administrateur</Badge>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {disabled && <Badge variant="outline">Désactivé</Badge>}
                    <Button
                      variant={disabled ? 'outline' : 'destructive'}
                      size="lg"
                      aria-label={`${disabled ? 'Réactiver' : 'Désactiver'} ${email}`}
                      disabled={isPending}
                      onClick={() => {
                        update.mutate({ id, disabled: !disabled });
                      }}
                    >
                      {disabled ? <UserCheckIcon /> : <UserXIcon />}
                      {disabled ? 'Réactiver' : 'Désactiver'}
                    </Button>
                    {(!disabled || hasSecondFactor) && (
                      <ActionsMenu label={`Autres actions pour ${email}`}>
                        {!disabled && (
                          <DropdownMenuItem
                            disabled={isPending}
                            onClick={() => {
                              reset.mutate(id);
                            }}
                          >
                            <KeyRoundIcon />
                            Réinitialiser le mot de passe
                          </DropdownMenuItem>
                        )}
                        {hasSecondFactor && (
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => {
                              removal.mutate(id);
                            }}
                          >
                            <ShieldOffIcon />
                            Réinitialiser la double authentification
                          </DropdownMenuItem>
                        )}
                      </ActionsMenu>
                    )}
                  </div>
                )}
              </div>
              {reset.data && reset.variables === id && (
                <div className="grid gap-2 rounded-md border p-4">
                  <CopyField
                    key={reset.data.token}
                    label="Lien de réinitialisation"
                    value={passwordResetLink(reset.data.token)}
                  />
                  <p className="text-sm">
                    Copiez-le maintenant et transmettez-le vous-même : il ne sera plus affiché
                    ensuite. Il ne sert qu’une fois et expire le{' '}
                    {formatDateTime(reset.data.expiresAt)}. L’ancien mot de passe reste valable tant
                    que le lien n’a pas servi.
                  </p>
                </div>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
