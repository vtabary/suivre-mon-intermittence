import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';
import { setSession, signOut } from '@/lib/session';

interface AlreadySignedInProps {
  email: string;
  /** What signing out makes possible, after "Déconnectez-le pour". */
  purpose: string;
}

/** Asks before a link replaces the account of this device. */
export function AlreadySignedIn({ email, purpose }: AlreadySignedInProps) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      setSession(client, { status: 'signed-out' });
    },
  });
  return (
    <WelcomeLayout
      title="Déjà connecté"
      description={`Cet appareil est connecté au compte ${email}. Déconnectez-le pour ${purpose}.`}
    >
      <div className="grid gap-4">
        {error && <FormError>{describeError(error)}</FormError>}
        <Button asChild size="lg">
          <Link to="/">Garder ce compte</Link>
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={() => {
            mutate();
          }}
        >
          Se déconnecter
        </Button>
      </div>
    </WelcomeLayout>
  );
}
