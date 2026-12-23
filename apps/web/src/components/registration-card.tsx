import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { FormError } from '@/components/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { instanceSettingsQuery, updateInstanceSettings } from '@/lib/administration';
import { describeError } from '@/lib/api';

/** Choice of who can create an account. */
export function RegistrationCard() {
  const id = useId();
  const client = useQueryClient();
  const settings = useQuery(instanceSettingsQuery);
  const update = useMutation({
    mutationFn: updateInstanceSettings,
    onSuccess: (saved) => {
      client.setQueryData(instanceSettingsQuery.queryKey, saved);
    },
  });
  const error = update.error ?? settings.error;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Inscriptions</h2>
        </CardTitle>
        <CardDescription>
          Fermées, elles restent possibles avec un lien d’invitation. Les comptes existants ne sont
          pas concernés.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <div className="grid gap-1">
            <Label htmlFor={id}>Inscriptions libres</Label>
            <p id={`${id}-hint`} className="text-sm text-muted-foreground">
              Toute personne qui peut ouvrir l’application peut créer un compte.
            </p>
          </div>
          <Switch
            id={id}
            aria-describedby={`${id}-hint`}
            checked={settings.data?.openRegistration ?? false}
            disabled={!settings.data || update.isPending}
            onCheckedChange={(openRegistration) => {
              update.mutate({ openRegistration });
            }}
          />
        </div>
        {error && <FormError>{describeError(error)}</FormError>}
      </CardContent>
    </Card>
  );
}
