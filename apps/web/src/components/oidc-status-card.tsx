import { useQuery } from '@tanstack/react-query';
import { FormError } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { oidcStatusQuery } from '@/lib/administration';
import { describeError } from '@/lib/api';

/** Configuration of the identity provider, which is only changed on the server. */
export function OidcStatusCard() {
  const { data, error } = useQuery(oidcStatusQuery);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Fournisseur d’identité (OIDC)</h2>
        </CardTitle>
        <CardDescription>
          {data === null
            ? 'Aucun fournisseur n’est configuré. Il se règle sur le serveur, comme l’explique la documentation.'
            : 'Il se règle sur le serveur. Son secret n’est jamais affiché.'}
        </CardDescription>
      </CardHeader>
      {(data ?? error) && (
        <CardContent className="grid gap-4">
          {error && <FormError>{describeError(error)}</FormError>}
          {data && (
            <dl className="grid gap-3 text-sm">
              <Detail name="État">
                <Badge variant={data.reachable ? 'secondary' : 'destructive'}>
                  {data.reachable ? 'Joignable' : 'Injoignable'}
                </Badge>
              </Detail>
              <Detail name="Nom affiché">{data.label}</Detail>
              <Detail name="Adresse">{data.issuer}</Detail>
              <Detail name="Identifiant client">{data.clientId}</Detail>
              <Detail name="Adresse de retour à déclarer">{data.redirectUri}</Detail>
            </dl>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function Detail({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="font-medium break-all">{children}</dd>
    </div>
  );
}
