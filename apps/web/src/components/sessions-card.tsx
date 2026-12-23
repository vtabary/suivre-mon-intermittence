import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormError } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { openSessionsQuery, revokeOtherSessions, revokeSession } from '@/lib/account';
import { ApiError, describeError } from '@/lib/api';
import { describeDevice } from '@/lib/device';

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Devices on which the account is signed in. */
export function SessionsCard() {
  const client = useQueryClient();
  const sessions = useQuery(openSessionsQuery);
  const revocation = useMutation({
    mutationFn: async (id: string) => {
      try {
        await (id === 'others' ? revokeOtherSessions() : revokeSession(id));
      } catch (error) {
        // The session ended in the meantime: the result is the one expected.
        if (!(error instanceof ApiError && error.code === 'not_found')) throw error;
      }
    },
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
          {sessions.data?.map(({ id, current, userAgent, lastSeenAt }) => {
            const device = describeDevice(userAgent);
            return (
              <li key={id} className="flex min-h-16 items-center justify-between gap-4 py-2">
                <div>
                  <p className="font-medium">{device}</p>
                  <p className="text-sm text-muted-foreground">
                    Dernière activité : {dateFormat.format(new Date(lastSeenAt))}
                  </p>
                </div>
                {current ? (
                  <Badge variant="secondary">Cet appareil</Badge>
                ) : (
                  <Button
                    variant="outline"
                    size="lg"
                    aria-label={`Déconnecter ${device}`}
                    disabled={revocation.isPending}
                    onClick={() => {
                      revocation.mutate(id);
                    }}
                  >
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
            variant="outline"
            size="lg"
            className="justify-self-start"
            disabled={revocation.isPending}
            onClick={() => {
              revocation.mutate('others');
            }}
          >
            Déconnecter tous les autres
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
