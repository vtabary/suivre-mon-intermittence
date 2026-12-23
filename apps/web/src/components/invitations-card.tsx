import { invitationLabelMaxLength } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CopyField } from '@/components/copy-field';
import { Field, FormError, readField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiError, describeError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import {
  createInvitation,
  invitationLink,
  invitationsQuery,
  revokeInvitation,
} from '@/lib/invitations';

/** Creation and revocation of the links that allow creating an account. */
export function InvitationsCard() {
  const client = useQueryClient();
  const invitations = useQuery(invitationsQuery);
  const refresh = () => client.invalidateQueries({ queryKey: invitationsQuery.queryKey });
  const creation = useMutation({ mutationFn: createInvitation, onSettled: refresh });
  const revocation = useMutation({
    mutationFn: async (id: string) => {
      try {
        await revokeInvitation(id);
      } catch (error) {
        // The link was used or revoked in the meantime: it no longer works either way.
        if (!(error instanceof ApiError && error.code === 'not_found')) throw error;
      }
    },
    onSuccess: (_, id) => {
      if (creation.data?.invitation.id === id) creation.reset();
    },
    onSettled: refresh,
  });
  const error = creation.error ?? revocation.error ?? invitations.error;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Invitations</h2>
        </CardTitle>
        <CardDescription>
          Chaque lien permet de créer un seul compte, pendant 7 jours. Aucun e-mail n’est envoyé :
          transmettez le lien vous-même.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        <form
          className="grid max-w-md gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            creation.mutate(
              { label: readField(form, 'label') },
              {
                onSuccess: () => {
                  form.reset();
                },
              },
            );
          }}
        >
          <Field
            label="Pour qui ? (facultatif)"
            name="label"
            required={false}
            autoComplete="off"
            maxLength={invitationLabelMaxLength}
            hint="Visible uniquement ici, pour reconnaître l’invitation."
          />
          <Button
            type="submit"
            size="lg"
            disabled={creation.isPending}
            className="justify-self-start"
          >
            Créer un lien
          </Button>
        </form>
        {creation.data && (
          <div className="grid gap-2 rounded-md border p-4">
            <CopyField
              key={creation.data.invitation.id}
              label="Lien d’invitation"
              value={invitationLink(creation.data.token)}
            />
            <p className="text-sm">Copiez-le maintenant : il ne sera plus affiché ensuite.</p>
          </div>
        )}
        {error && <FormError>{describeError(error)}</FormError>}
        {invitations.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">Aucune invitation en attente.</p>
        )}
        {invitations.data && invitations.data.length > 0 && (
          <ul aria-label="Invitations en attente" className="divide-y">
            {invitations.data.map(({ id, label, createdAt, expiresAt }) => {
              const name = label || 'Sans nom';
              return (
                <li key={id} className="flex min-h-16 items-center justify-between gap-4 py-2">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{name}</p>
                    <p className="text-sm text-muted-foreground">
                      Créée le {formatDateTime(createdAt)}, expire le {formatDateTime(expiresAt)}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="lg"
                    aria-label={`Révoquer l’invitation : ${name}`}
                    disabled={revocation.isPending}
                    onClick={() => {
                      revocation.mutate(id);
                    }}
                  >
                    Révoquer
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
