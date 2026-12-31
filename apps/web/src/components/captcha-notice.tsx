import { useQuery } from '@tanstack/react-query';
import { Hint } from '@/components/hint';
import { signInOptionsQuery } from '@/lib/session';

/** Explains, above the button of a public form, why sending it can take a moment. */
export function CaptchaNotice() {
  // Only reads what the page has loaded: asking again after a failure would hide the form.
  const { data: options } = useQuery({ ...signInOptionsQuery, enabled: false });
  if (!options?.captcha) return null;
  return (
    <Hint>
      Formulaire protégé contre les robots :{' '}
      {options.turnstile
        ? 'à l’envoi, Cloudflare Turnstile vérifie votre navigateur et reçoit votre adresse IP. Une case à cocher peut s’afficher.'
        : 'à l’envoi, votre appareil fait un calcul qui peut prendre quelques secondes. Aucun autre site n’est contacté.'}
    </Hint>
  );
}
