import { emailChangesPerHour } from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MailIcon, SaveIcon } from 'lucide-react';
import { Field, FormError, readField } from '@/components/form';
import type { Close } from '@/components/form-drawer';
import { Button } from '@/components/ui/button';
import { changeEmail } from '@/lib/account';
import { describeError } from '@/lib/api';
import { sessionQuery, useAccount } from '@/lib/session';

interface EmailFormProps {
  /** Without a password, the server requires a recent sign-in. */
  hasPassword: boolean;
  /** Whether the new address has to be confirmed with a link. */
  emailEnabled: boolean;
  onClose: Close;
}

export function EmailForm({ hasPassword, emailEnabled, onClose }: EmailFormProps) {
  const client = useQueryClient();
  const account = useAccount();
  const { mutate, isPending, isSuccess, error, variables } = useMutation({
    mutationFn: changeEmail,
    onSuccess: async () => {
      if (emailEnabled) return;
      await client.invalidateQueries({ queryKey: sessionQuery.queryKey });
      await onClose();
    },
  });

  if (emailEnabled && isSuccess) {
    return (
      <div className="grid max-w-md justify-items-start gap-5">
        <p role="status">
          Si aucun autre compte n’utilise{' '}
          <strong className="break-all">{variables.newEmail}</strong>, un lien vient d’y être
          envoyé. Ouvrez-le dans les 24 heures pour terminer le changement.
        </p>
        <p className="text-sm">
          D’ici là, votre adresse actuelle reste valable. Si le message n’arrive pas, regardez dans
          les indésirables.
        </p>
        <Button variant="outline" size="lg" onClick={() => void onClose()}>
          Fermer
        </Button>
      </div>
    );
  }

  return (
    <form
      className="grid max-w-md gap-5"
      aria-label="Modifier l’adresse e-mail"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        mutate({
          newEmail: readField(form, 'newEmail'),
          ...(hasPassword && { password: readField(form, 'password') }),
        });
      }}
    >
      <p className="text-sm">
        Adresse actuelle : <strong className="break-all">{account?.email}</strong>
      </p>
      <Field
        label="Nouvelle adresse e-mail"
        name="newEmail"
        type="email"
        autoComplete="email"
        maxLength={254}
        hint={
          emailEnabled
            ? `Un lien y sera envoyé. L’adresse ne change qu’une fois ce lien ouvert, en étant connecté à votre compte. ${String(emailChangesPerHour)} demandes au plus par heure.`
            : 'Elle remplace aussitôt l’ancienne pour vous connecter. Vérifiez-la bien : ce serveur n’envoie pas d’e-mail de confirmation.'
        }
      />
      {hasPassword ? (
        <Field
          label="Votre mot de passe"
          name="password"
          type="password"
          autoComplete="current-password"
        />
      ) : (
        <p className="text-sm">
          Par sécurité, il faut s’être connecté depuis moins de 24 heures. Votre connexion avec le
          fournisseur d’identité ne change pas.
        </p>
      )}
      {error && <FormError>{describeError(error)}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          {emailEnabled ? <MailIcon /> : <SaveIcon />}
          {emailEnabled ? 'Recevoir un lien' : 'Enregistrer'}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => void onClose()}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
