import { PencilIcon } from 'lucide-react';
import { ButtonLink } from '@/components/button-link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { emailFormPath, useAccount } from '@/lib/session';

/** Address of the account, which can be changed. */
export function EmailCard() {
  const account = useAccount();
  if (!account) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Adresse e-mail</h2>
        </CardTitle>
        <CardDescription>
          Votre compte utilise <strong className="break-all">{account.email}</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ButtonLink variant="outline" size="lg" to={emailFormPath} preventScrollReset>
          <PencilIcon />
          Modifier l’adresse e-mail
        </ButtonLink>
      </CardContent>
    </Card>
  );
}
