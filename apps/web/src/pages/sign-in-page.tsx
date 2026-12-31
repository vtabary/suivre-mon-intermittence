import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogInIcon, UserPlusIcon } from 'lucide-react';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { CaptchaNotice } from '@/components/captcha-notice';
import { Field, FormError, readField } from '@/components/form';
import { OidcButton } from '@/components/oidc-button';
import { PasskeyButton } from '@/components/passkey-button';
import { Button } from '@/components/ui/button';
import { Loading } from '@/layout/loading';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { canUsePasskeys } from '@/lib/passkeys';
import { forgottenPasswordPath } from '@/lib/password-resets';
import { registrationPath, setSession, signIn, signInOptionsQuery } from '@/lib/session';
import { SetupPage } from '@/pages/setup-page';

interface SignInPageProps {
  /** Confirms that the account has just been deleted. */
  accountDeleted?: boolean | undefined;
}

export function SignInPage({ accountDeleted = false }: SignInPageProps) {
  const options = useQuery(signInOptionsQuery);
  const oidc = options.data?.oidc;
  if (options.isPending) return <Loading />;
  if (options.data?.setupRequired) return <SetupPage />;

  return (
    <WelcomeLayout title="Connexion">
      <div className="grid gap-5">
        {accountDeleted && (
          <p role="status" className="text-sm font-medium">
            Votre compte et toutes vos données ont été supprimés.
          </p>
        )}
        <PasswordForm
          canRegister={options.data?.openRegistration ?? false}
          canRecover={options.data?.emailEnabled ?? false}
        />
        {canUsePasskeys(options.data) && <PasskeyButton />}
        {oidc && <OidcButton provider={oidc} />}
      </div>
    </WelcomeLayout>
  );
}

interface PasswordFormProps {
  canRegister: boolean;
  /** A forgotten password can be replaced with a link received by e-mail. */
  canRecover: boolean;
}

function PasswordForm({ canRegister, canRecover }: PasswordFormProps) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: signIn,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        mutate({ email: readField(form, 'email'), password: readField(form, 'password') });
      }}
    >
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="username" />
      <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" />
      {error && <FormError>{describeError(error)}</FormError>}
      <CaptchaNotice />
      <Button type="submit" size="lg" disabled={isPending}>
        <LogInIcon />
        Se connecter
      </Button>
      {canRegister && (
        <ButtonLink variant="outline" size="lg" to={registrationPath}>
          <UserPlusIcon />
          Créer un compte
        </ButtonLink>
      )}
      <p className="text-sm text-muted-foreground">
        {canRecover ? (
          <Link to={forgottenPasswordPath} className="underline underline-offset-4">
            Mot de passe oublié ?
          </Link>
        ) : (
          'Mot de passe oublié ? Demandez un lien de réinitialisation à l’administrateur.'
        )}
      </p>
    </form>
  );
}
