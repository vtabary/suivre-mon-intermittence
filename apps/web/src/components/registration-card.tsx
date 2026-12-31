import { useQuery } from '@tanstack/react-query';
import { FormError, SwitchField } from '@/components/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { oidcStatusQuery } from '@/lib/administration';
import { describeError } from '@/lib/api';
import { useInstanceSettings } from '@/lib/instance-settings';

/** Choice of who can create an account. */
export function RegistrationCard() {
  const { setting, error } = useInstanceSettings();
  const { data: provider } = useQuery(oidcStatusQuery);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Inscriptions</h2>
        </CardTitle>
        <CardDescription>
          Fermées, les inscriptions restent possibles avec un lien d’invitation. Les comptes
          existants ne sont pas concernés.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <SwitchField
          label="Inscriptions libres"
          hint="Toute personne qui peut ouvrir l’application peut créer un compte avec un mot de passe."
          {...setting('openRegistration')}
        />
        {provider && (
          <SwitchField
            label={`Inscription avec ${provider.label}`}
            hint={`La première connexion avec ${provider.label} crée un compte.`}
            {...setting('openOidcRegistration')}
          />
        )}
        {error && <FormError>{describeError(error)}</FormError>}
      </CardContent>
    </Card>
  );
}
