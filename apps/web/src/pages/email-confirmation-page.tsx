import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MailCheckIcon } from 'lucide-react';
import { useLocation } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Page } from '@/layout/page';
import { confirmEmail, readNewEmail } from '@/lib/account';
import { describeError } from '@/lib/api';
import { sessionQuery, useAccount } from '@/lib/session';

/**
 * Opened once signed in, from a link that confirms the address of the account or replaces it. The
 * token is after the `#`.
 */
export function EmailConfirmationPage() {
  const token = useLocation().hash.slice(1);
  const client = useQueryClient();
  const account = useAccount();
  const newEmail = readNewEmail(token);
  const { mutate, isPending, error } = useMutation({
    mutationFn: confirmEmail,
    onSuccess: () => client.invalidateQueries({ queryKey: sessionQuery.queryKey }),
  });
  if (!account) return null;
  const isDone = account.emailConfirmed && (newEmail ?? account.email) === account.email;

  return (
    <Page title="Adresse e-mail">
      <div className="grid justify-items-start gap-4">
        {isDone ? (
          <>
            <p role="status">
              L’adresse <strong className="break-all">{account.email}</strong> est confirmée.
            </p>
            <ButtonLink size="lg" to="/">
              Continuer
            </ButtonLink>
          </>
        ) : (
          <>
            {newEmail === undefined ? (
              <p>
                Confirmez que l’adresse <strong className="break-all">{account.email}</strong> est
                bien la vôtre. Elle servira à choisir un nouveau mot de passe en cas d’oubli.
              </p>
            ) : (
              <p>
                L’adresse <strong className="break-all">{newEmail}</strong> remplacera{' '}
                <strong className="break-all">{account.email}</strong> pour vous connecter et
                recevoir les messages de votre compte.
              </p>
            )}
            {error && <FormError>{describeError(error)}</FormError>}
            <Button
              size="lg"
              disabled={isPending}
              onClick={() => {
                mutate(token);
              }}
            >
              <MailCheckIcon />
              {newEmail === undefined ? 'Confirmer mon adresse' : 'Changer mon adresse'}
            </Button>
          </>
        )}
      </div>
    </Page>
  );
}
