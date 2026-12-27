import { useMutation, useQuery } from '@tanstack/react-query';
import { MailIcon } from 'lucide-react';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { requestEmailConfirmation } from '@/lib/account';
import { describeError } from '@/lib/api';
import { signInOptionsQuery, useAccount } from '@/lib/session';

/** Reminder to confirm the address. Hidden once it is done, or when no e-mail can be sent. */
export function EmailConfirmationCard() {
  const account = useAccount();
  const { data: options } = useQuery(signInOptionsQuery);
  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationFn: requestEmailConfirmation,
  });
  if (!account || account.emailConfirmed || !options?.emailEnabled) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Confirmez votre adresse e-mail</h2>
        </CardTitle>
        <CardDescription>
          Un lien envoyé à <span className="break-all">{account.email}</span> permet de la
          confirmer. Sans cela, vous ne pourrez pas choisir vous-même un nouveau mot de passe en cas
          d’oubli.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid justify-items-start gap-4">
        {error && <FormError>{describeError(error)}</FormError>}
        {isSuccess && (
          <p role="status" className="text-sm">
            Lien envoyé. S’il n’arrive pas, regardez dans les indésirables.
          </p>
        )}
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={() => {
            mutate(account.email);
          }}
        >
          <MailIcon />
          {isPending ? 'Envoi en cours…' : 'Recevoir un lien'}
        </Button>
      </CardContent>
    </Card>
  );
}
