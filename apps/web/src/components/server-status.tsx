import { RefreshCwIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { healthQuery } from '@/lib/health';
import { useQuery } from '@tanstack/react-query';

const states = {
  loading: {
    label: 'Vérification…',
    detail: 'Le serveur est en cours d’interrogation.',
    variant: 'secondary',
  },
  ok: {
    label: 'En service',
    detail: 'Le serveur et la base de données répondent.',
    variant: 'default',
  },
  degraded: {
    label: 'En panne',
    detail: 'Le serveur répond, mais pas sa base de données. Consultez les journaux du serveur.',
    variant: 'destructive',
  },
  unreachable: {
    label: 'Injoignable',
    detail: 'Le serveur ne répond pas. Vérifiez qu’il est lancé et que vous êtes sur son réseau.',
    variant: 'destructive',
  },
} as const;

export function ServerStatus() {
  const { data, isError, isFetching, refetch } = useQuery(healthQuery);

  // A failed refresh keeps the previous data: the error must win over it.
  let state: keyof typeof states = 'loading';
  if (isError) state = 'unreachable';
  else if (data) state = data.status === 'ok' ? 'ok' : 'degraded';
  const { label, detail, variant } = states[state];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>État du serveur</h2>
        </CardTitle>
        <CardDescription>Vérifié toutes les 15 secondes.</CardDescription>
        <CardAction>
          <Badge variant={variant}>{label}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="grid justify-items-start gap-4">
        <p role="status">{detail}</p>
        {variant === 'destructive' && (
          <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
            <RefreshCwIcon />
            Réessayer
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
