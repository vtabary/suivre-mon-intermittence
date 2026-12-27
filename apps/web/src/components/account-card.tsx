import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOutIcon } from 'lucide-react';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { describeError } from '@/lib/api';
import { sessionQuery, setSession, signOut } from '@/lib/session';

export function AccountCard() {
  const client = useQueryClient();
  const { data } = useQuery(sessionQuery);
  const { mutate, isPending, error } = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      setSession(client, { status: 'signed-out' });
    },
  });
  if (data?.status !== 'signed-in') return null;
  const { email, role } = data.account;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Compte</h2>
        </CardTitle>
        <CardDescription className="break-all">
          {role === 'admin' ? `${email} (administrateur)` : email}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid justify-items-start gap-4">
        {error && <FormError>{describeError(error)}</FormError>}
        <Button
          variant="outline"
          size="lg"
          disabled={isPending}
          onClick={() => {
            mutate();
          }}
        >
          <LogOutIcon />
          Se déconnecter
        </Button>
      </CardContent>
    </Card>
  );
}
