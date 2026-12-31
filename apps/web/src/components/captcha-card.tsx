import { useQuery } from '@tanstack/react-query';
import { FormError, SwitchField } from '@/components/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { describeError } from '@/lib/api';
import { useInstanceSettings } from '@/lib/instance-settings';
import { signInOptionsQuery } from '@/lib/session';

const computationHint =
  'À l’envoi, l’appareil du visiteur fait un calcul, en général d’une à quelques secondes. Il n’y a pas d’image à reconnaître, et aucun autre site n’est contacté. Ce calcul freine les robots courants, mais n’arrête pas une attaque préparée contre cette application.';
const turnstileHint =
  'À l’envoi, Cloudflare Turnstile vérifie le navigateur du visiteur et reçoit son adresse IP. Si Cloudflare est en panne ou si les clés sont fausses, personne ne peut se connecter avec un mot de passe : essayez dans une fenêtre privée avant de vous déconnecter.';

/** Choice of whether the public forms are protected from robots. */
export function CaptchaCard() {
  const { setting, error } = useInstanceSettings();
  const { data: options } = useQuery(signInOptionsQuery);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Protection contre les robots</h2>
        </CardTitle>
        <CardDescription>
          Concerne les formulaires ouverts sans compte : connexion avec un mot de passe, création
          d’un compte, même sur invitation, et mot de passe oublié.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <SwitchField
          label="Captcha"
          hint={options?.turnstile ? turnstileHint : computationHint}
          {...setting('captcha')}
        />
        {error && <FormError>{describeError(error)}</FormError>}
      </CardContent>
    </Card>
  );
}
