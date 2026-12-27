import { invitationLabelMaxLength } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BanIcon, LinkIcon } from 'lucide-react';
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
import { signInOptionsQuery } from '@/lib/session';

/** Creation and revocation of the links that allow creating an account. */
export function InvitationsCard() {
  const client = useQueryClient();
  const invitations = useQuery(invitationsQuery);
  const { data: options } = useQuery(signInOptionsQuery);
  const emailEnabled = options?.emailEnabled ?? false;
  const refresh = () => client.invalidateQueries({ queryKey: invitationsQuery.queryKey });
  const creation = useMutation({ mutationFn: createInvitation, onSettled: refresh });
  const revocation = useMutation({
    mutationFn: async (id: string) => {
      try {
        await revokeInvitation(id);
      } catch (error) {
        // The link was used or revoked in the meantime: it no longer works either way.
        if (!(error instanceof ApiError && error.code === 'NOT_FOUND')) throw error;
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
          Chaque lien permet de créer un seul compte, pendant 7 jours.{' '}
          {emailEnabled
            ? 'Il peut être envoyé par e-mail, ou transmis par vous-même.'
            : 'Aucun e-mail n’est envoyé : transmettez le lien vous-même.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        <form
          className="grid max-w-md gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const email = readField(form, 'email');
            creation.mutate(
              { label: readField(form, 'label'), ...(email && { email }) },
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
          {emailEnabled && (
            <Field
              label="Adresse e-mail (facultatif)"
              name="email"
              type="email"
              required={false}
              autoComplete="off"
              hint="Le lien y sera envoyé, en plus d’être affiché ici."
            />
          )}
          <Button
            type="submit"
            size="lg"
            disabled={creation.isPending}
            className="justify-self-start"
          >
            <LinkIcon />
            {creation.isPending && creation.variables.email ? 'Envoi en cours…' : 'Créer un lien'}
          </Button>
        </form>
        {creation.data && (
          <div className="grid gap-2 rounded-md border p-4">
            {creation.data.invitation.email && (
              <p role="status" className="text-sm font-medium break-words">
                Invitation envoyée à {creation.data.invitation.email}.
              </p>
            )}
            {creation.variables.email && !creation.data.invitation.email && (
              <FormError>
                L’e-mail n’a pas pu être envoyé : transmettez le lien vous-même. Les journaux du
                serveur en indiquent la raison.
              </FormError>
            )}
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
            {invitations.data.map(({ id, label, email, createdAt, expiresAt }) => {
              const name = label || (email ?? 'Sans nom');
              return (
                <li key={id} className="flex min-h-16 items-center justify-between gap-4 py-2">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{name}</p>
                    {email && email !== name && <p className="text-sm break-all">{email}</p>}
                    <p className="text-sm text-muted-foreground">
                      Créée le {formatDateTime(createdAt)}, expire le {formatDateTime(expiresAt)}
                    </p>
                  </div>
                  <Button
                    variant="destructive"
                    size="lg"
                    aria-label={`Révoquer l’invitation : ${name}`}
                    disabled={revocation.isPending}
                    onClick={() => {
                      revocation.mutate(id);
                    }}
                  >
                    <BanIcon />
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
