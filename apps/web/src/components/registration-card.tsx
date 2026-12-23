import type { InstanceSettings } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { FormError } from '@/components/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  instanceSettingsQuery,
  oidcStatusQuery,
  updateInstanceSettings,
} from '@/lib/administration';
import { describeError } from '@/lib/api';
import { signInOptionsQuery } from '@/lib/session';

/** Choice of who can create an account, and of how people sign in. */
export function RegistrationCard() {
  const client = useQueryClient();
  const settings = useQuery(instanceSettingsQuery);
  const { data: provider } = useQuery(oidcStatusQuery);
  const update = useMutation({
    mutationFn: updateInstanceSettings,
    onSuccess: (saved) => {
      client.setQueryData(instanceSettingsQuery.queryKey, saved);
      return client.invalidateQueries({ queryKey: signInOptionsQuery.queryKey });
    },
  });
  const error = update.error ?? settings.error;

  const setting = (name: keyof InstanceSettings) => ({
    checked: settings.data?.[name] ?? false,
    disabled: !settings.data || update.isPending,
    onChange: (checked: boolean) => {
      if (settings.data) update.mutate({ ...settings.data, [name]: checked });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Inscriptions et connexion</h2>
        </CardTitle>
        <CardDescription>
          Fermées, les inscriptions restent possibles avec un lien d’invitation. Les comptes
          existants ne sont pas concernés.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Setting
          label="Inscriptions libres"
          hint="Toute personne qui peut ouvrir l’application peut créer un compte avec un mot de passe."
          {...setting('openRegistration')}
        />
        {provider && (
          <>
            <Setting
              label={`Inscription avec ${provider.label}`}
              hint={`La première connexion avec ${provider.label} crée un compte.`}
              {...setting('openOidcRegistration')}
            />
            <Setting
              label="Masquer la connexion par mot de passe"
              hint="Elle reste accessible par un lien, en secours si le fournisseur est en panne."
              {...setting('hidePasswordSignIn')}
            />
          </>
        )}
        {error && <FormError>{describeError(error)}</FormError>}
      </CardContent>
    </Card>
  );
}

interface SettingProps {
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}

function Setting({ label, hint, checked, disabled, onChange }: SettingProps) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div className="grid gap-1">
        <Label htmlFor={id}>{label}</Label>
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-hint`}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  );
}
