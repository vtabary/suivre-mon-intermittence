import type { Account } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { DeletionButton } from '@/components/deletion-button';
import { PasswordPrompt } from '@/components/password-prompt';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { deleteAccount, signInMethodsQuery } from '@/lib/account';
import { describeError } from '@/lib/api';
import { setSession, useAccount } from '@/lib/session';

const label = 'Supprimer mon compte';

/** Lets people leave with their data. The administrator is told why they cannot. */
export function AccountDeletionCard() {
  const account = useAccount();
  if (!account) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{label}</h2>
        </CardTitle>
        <CardDescription>
          {account.role === 'admin'
            ? 'Le compte administrateur ne peut pas être supprimé : plus personne ne pourrait gérer les autres comptes.'
            : 'Efface votre compte et toutes vos données : profil, employeurs, contrats, dates, paiements, absences, formations et droits.'}
        </CardDescription>
      </CardHeader>
      {account.role !== 'admin' && <Deletion account={account} />}
    </Card>
  );
}

function Deletion({ account }: { account: Account }) {
  const client = useQueryClient();
  const { data: methods } = useQuery(signInMethodsQuery);
  const [isAsking, setIsAsking] = useState(false);
  const leave = () => {
    setSession(client, { status: 'signed-out', accountDeleted: true });
  };
  const deletion = useMutation({ mutationFn: deleteAccount, onSuccess: leave });
  if (!methods) return null;

  return (
    <CardContent className="grid justify-items-start gap-4">
      <p className="text-sm">
        <strong>La suppression est immédiate et définitive.</strong> Pour garder une copie de vos
        dates, exportez-les d’abord depuis le menu de la page « Contrats ». Les sauvegardes du
        serveur, s’il y en a, peuvent encore contenir vos données.
      </p>
      {!methods.password && (
        <DeletionButton
          label={label}
          description={`Le compte ${account.email} et toutes ses données seront définitivement perdus.`}
          onDelete={() => deleteAccount()}
          onDeleted={() => {
            leave();
            return Promise.resolve();
          }}
        />
      )}
      {methods.password && !isAsking && (
        <Button
          variant="destructive"
          size="lg"
          onClick={() => {
            deletion.reset();
            setIsAsking(true);
          }}
        >
          <Trash2Icon />
          {label}
        </Button>
      )}
      {methods.password && isAsking && (
        <PasswordPrompt
          action="Supprimer définitivement"
          isDestructive
          isPending={deletion.isPending}
          error={deletion.error && describeError(deletion.error)}
          onSubmit={(password) => {
            deletion.mutate(password);
          }}
          onCancel={() => {
            setIsAsking(false);
          }}
        />
      )}
    </CardContent>
  );
}
