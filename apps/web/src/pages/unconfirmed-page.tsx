import { linkPaths, type Account } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import { LogOutIcon, PencilIcon } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'react-router';
import { EmailConfirmationRequest } from '@/components/email-confirmation-request';
import { EmailForm } from '@/components/email-form';
import { EmailLink } from '@/components/email-link';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Loading } from '@/layout/loading';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { signInMethodsQuery } from '@/lib/account';
import { describeError } from '@/lib/api';
import { useSignOut } from '@/lib/session';

/** Replaces the whole application until the address is confirmed. Also opens the link received. */
export function UnconfirmedPage({ account: { email } }: { account: Account }) {
  const { pathname } = useLocation();
  const [isChanging, setIsChanging] = useState(false);
  const signOut = useSignOut();

  if (pathname.replace(/\/+$/, '') === linkPaths.emailConfirmation) {
    return (
      <WelcomeLayout title="Adresse e-mail">
        <EmailLink />
      </WelcomeLayout>
    );
  }
  if (isChanging) {
    return (
      <WelcomeLayout title="Modifier l’adresse e-mail">
        <AddressCorrection
          onClose={() => {
            setIsChanging(false);
          }}
        />
      </WelcomeLayout>
    );
  }
  return (
    <WelcomeLayout
      title="Confirmez votre adresse e-mail"
      description={`Pour utiliser l’application, ouvrez le lien envoyé à ${email}. Il est valable 24 heures.`}
    >
      <div className="grid gap-4">
        <p className="text-sm">
          Pas de message, ou un lien expiré ? Demandez-en un autre, ou corrigez votre adresse. Si
          vous l’avez confirmée sur un autre appareil, rechargez cette page.
        </p>
        <EmailConfirmationRequest email={email} />
        <Button
          variant="outline"
          size="lg"
          onClick={() => {
            setIsChanging(true);
          }}
        >
          <PencilIcon />
          Modifier l’adresse e-mail
        </Button>
        {signOut.error && <FormError>{describeError(signOut.error)}</FormError>}
        <Button
          variant="ghost"
          size="lg"
          disabled={signOut.isPending}
          onClick={() => {
            signOut.mutate();
          }}
        >
          <LogOutIcon />
          Se déconnecter
        </Button>
      </div>
    </WelcomeLayout>
  );
}

/** Form for an address that was mistyped. */
function AddressCorrection({ onClose }: { onClose: () => void }) {
  const { data: methods, error } = useQuery(signInMethodsQuery);
  if (!methods) return error ? <FormError>{describeError(error)}</FormError> : <Loading />;
  return (
    <EmailForm
      hasPassword={methods.password}
      emailEnabled
      onClose={() => {
        onClose();
        return Promise.resolve();
      }}
    />
  );
}
