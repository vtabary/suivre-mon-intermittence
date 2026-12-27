import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOutIcon } from 'lucide-react';
import { FormError } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { openSessionsQuery, revokeOtherSessions, revokeSession } from '@/lib/account';
import { describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import { describeDevice } from '@/lib/device';

/** Devices on which the account is signed in. */
export function SessionsCard() {
  const client = useQueryClient();
  const sessions = useQuery(openSessionsQuery);
  const revocation = useMutation({
    // Without a session, signs out all the others.
    mutationFn: (token?: string) =>
      token === undefined ? revokeOtherSessions() : revokeSession(token),
    onSettled: () => client.invalidateQueries({ queryKey: openSessionsQuery.queryKey }),
  });
  const error = revocation.error ?? sessions.error;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Appareils connectés</h2>
        </CardTitle>
        <CardDescription>
          Un appareil est déconnecté après 30 jours sans utilisation.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="divide-y">
          {sessions.data?.map(({ id, token, current, userAgent, updatedAt }) => {
            const device = describeDevice(userAgent ?? null);
            return (
              <li key={id} className="flex min-h-16 items-center justify-between gap-4 py-2">
                <div>
                  <p className="font-medium">{device}</p>
                  <p className="text-sm text-muted-foreground">
                    Dernière activité : {formatDateTime(updatedAt)}
                  </p>
                </div>
                {current ? (
                  <Badge variant="secondary">Cet appareil</Badge>
                ) : (
                  <Button
                    variant="destructive"
                    size="lg"
                    aria-label={`Déconnecter ${device}`}
                    disabled={revocation.isPending}
                    onClick={() => {
                      revocation.mutate(token);
                    }}
                  >
                    <LogOutIcon />
                    Déconnecter
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {error && <FormError>{describeError(error)}</FormError>}
        {sessions.data && sessions.data.length > 1 && (
          <Button
            variant="destructive"
            size="lg"
            className="justify-self-start"
            disabled={revocation.isPending}
            onClick={() => {
              revocation.mutate(undefined);
            }}
          >
            <LogOutIcon />
            Déconnecter tous les autres
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
