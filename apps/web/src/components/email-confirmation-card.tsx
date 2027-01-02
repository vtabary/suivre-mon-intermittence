import { useQuery } from '@tanstack/react-query';
import { EmailConfirmationRequest } from '@/components/email-confirmation-request';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { signInOptionsQuery, useAccount } from '@/lib/session';

/**
 * Reminder for the administrator, the only one who can use the application before confirming their
 * address. Hidden once it is done, or when no e-mail can be sent.
 */
export function EmailConfirmationCard() {
  const account = useAccount();
  const { data: options } = useQuery(signInOptionsQuery);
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
        <EmailConfirmationRequest email={account.email} />
      </CardContent>
    </Card>
  );
}
