import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LinkIcon, UnlinkIcon } from 'lucide-react';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { signInMethodsQuery } from '@/lib/account';
import { describeError } from '@/lib/api';
import { linkOidc, unlinkOidc } from '@/lib/oidc';
import { signInOptionsQuery } from '@/lib/session';

/** Link between the account and the identity provider. Hidden when there is no provider. */
export function OidcLinkCard() {
  const client = useQueryClient();
  const { data: methods } = useQuery(signInMethodsQuery);
  const { data: options } = useQuery(signInOptionsQuery);
  const link = useMutation({ mutationFn: linkOidc });
  const unlink = useMutation({
    mutationFn: unlinkOidc,
    onSettled: () => client.invalidateQueries({ queryKey: signInMethodsQuery.queryKey }),
  });
  if (!methods?.oidc || !options?.oidc) return null;
  const { label, accountId } = methods.oidc;
  const { providerId } = options.oidc;
  const linked = accountId !== null;
  const error = link.error ?? unlink.error;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Connexion avec {label}</h2>
        </CardTitle>
        <CardDescription>
          {linked
            ? `Votre compte est lié : vous pouvez vous connecter avec ${label}.`
            : `Liez votre compte pour vous connecter avec ${label}, en plus de votre mot de passe.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid justify-items-start gap-4">
        {error && <FormError>{describeError(error)}</FormError>}
        {linked && !methods.password ? (
          <p className="text-sm">
            C’est votre seul moyen de connexion. Pour le délier, demandez d’abord à l’administrateur
            un lien de réinitialisation, qui permet de choisir un mot de passe.
          </p>
        ) : (
          <Button
            variant={linked ? 'destructive' : 'outline'}
            size="lg"
            disabled={link.isPending || unlink.isPending}
            onClick={() => {
              if (linked) unlink.mutate(accountId);
              else link.mutate(providerId);
            }}
          >
            {linked ? <UnlinkIcon /> : <LinkIcon />}
            {linked ? 'Délier' : 'Lier'} mon compte
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
