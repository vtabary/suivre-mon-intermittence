import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeftIcon, MailIcon } from 'lucide-react';
import { ButtonLink } from '@/components/button-link';
import { CaptchaNotice } from '@/components/captcha-notice';
import { Field, FormError, readField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Loading } from '@/layout/loading';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { requestPasswordReset } from '@/lib/password-resets';
import { signInOptionsQuery } from '@/lib/session';

const title = 'Mot de passe oublié';

/** Asks for a password reset link by e-mail, when the instance can send some. */
export function ForgottenPasswordPage() {
  const options = useQuery(signInOptionsQuery);
  const { mutate, isPending, isSuccess, error } = useMutation({ mutationFn: requestPasswordReset });

  const signInLink = (
    <ButtonLink variant="outline" size="lg" to="/">
      <ArrowLeftIcon />
      Revenir à la connexion
    </ButtonLink>
  );
  if (options.isPending) return <Loading />;
  if (options.data?.emailEnabled === false) {
    return (
      <WelcomeLayout
        title={title}
        description="Demandez un lien de réinitialisation à l’administrateur."
      >
        {signInLink}
      </WelcomeLayout>
    );
  }
  if (isSuccess) {
    return (
      <WelcomeLayout
        title={title}
        description="Si un compte utilise cette adresse et qu’elle a été confirmée, un lien vient d’y être envoyé. Il est valable une heure."
      >
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">
            Rien n’arrive ? Regardez dans les indésirables, puis demandez un lien à
            l’administrateur.
          </p>
          {signInLink}
        </div>
      </WelcomeLayout>
    );
  }
  return (
    <WelcomeLayout
      title={title}
      description="Indiquez l’adresse de votre compte pour recevoir un lien qui permet de choisir un nouveau mot de passe."
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          mutate(readField(event.currentTarget, 'email'));
        }}
      >
        <Field label="Adresse e-mail" name="email" type="email" autoComplete="username" />
        {error && <FormError>{describeError(error)}</FormError>}
        <CaptchaNotice />
        <Button type="submit" size="lg" disabled={isPending}>
          <MailIcon />
          Recevoir un lien
        </Button>
        {signInLink}
      </form>
    </WelcomeLayout>
  );
}
