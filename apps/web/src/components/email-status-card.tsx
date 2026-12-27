import type { EmailStatus } from '@smi/schemas';
import { useMutation, useQuery } from '@tanstack/react-query';
import { SendIcon } from 'lucide-react';
import { Detail } from '@/components/detail';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { emailStatusQuery, sendTestEmail } from '@/lib/administration';
import { describeError } from '@/lib/api';
import { useAccount } from '@/lib/session';

const securities: Record<NonNullable<EmailStatus>['security'], string> = {
  tls: 'TLS',
  starttls: 'STARTTLS',
  none: 'Aucun',
};

/** Configuration of the mail server, which is only changed on the server. */
export function EmailStatusCard() {
  const { data, error } = useQuery(emailStatusQuery);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Envoi d’e-mails (SMTP)</h2>
        </CardTitle>
        <CardDescription>
          {data === null
            ? 'Aucun serveur d’envoi n’est configuré : les liens sont à transmettre vous-même. Il se règle sur le serveur, comme l’explique la documentation.'
            : 'Il se règle sur le serveur. Son mot de passe n’est jamais affiché.'}
        </CardDescription>
      </CardHeader>
      {(data ?? error) && (
        <CardContent className="grid gap-6">
          {error && <FormError>{describeError(error)}</FormError>}
          {data && (
            <>
              <dl className="grid gap-3 text-sm">
                <Detail name="Serveur d’envoi">{`${data.host}:${String(data.port)}`}</Detail>
                <Detail name="Chiffrement">{securities[data.security]}</Detail>
                <Detail name="Identifiant">{data.user ?? 'Aucun'}</Detail>
                <Detail name="Expéditeur">{data.from}</Detail>
                <Detail name="Adresse des liens envoyés">{data.publicUrl}</Detail>
              </dl>
              <TestButton />
            </>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function TestButton() {
  const email = useAccount()?.email;
  const { mutate, isPending, isSuccess, error } = useMutation({ mutationFn: sendTestEmail });
  return (
    <div className="grid justify-items-start gap-4">
      <Button
        variant="outline"
        size="lg"
        disabled={isPending}
        onClick={() => {
          mutate();
        }}
      >
        <SendIcon />
        {isPending ? 'Envoi en cours…' : 'Envoyer un message d’essai'}
      </Button>
      {error && <FormError>{describeError(error)}</FormError>}
      {isSuccess && (
        <p role="status" className="text-sm">
          Message envoyé à {email}. S’il n’arrive pas, regardez dans les indésirables.
        </p>
      )}
    </div>
  );
}
