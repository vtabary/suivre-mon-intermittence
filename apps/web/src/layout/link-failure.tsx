import type { UseQueryResult } from '@tanstack/react-query';
import { RefreshCwIcon } from 'lucide-react';
import { ButtonLink } from '@/components/button-link';
import { Button } from '@/components/ui/button';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { describeError } from '@/lib/api';

interface LinkFailureProps {
  title: string;
  /** Failed check of the link. */
  check: UseQueryResult;
}

/** Explains why a link received from the administrator cannot be used. */
export function LinkFailure({ title, check }: LinkFailureProps) {
  return (
    <WelcomeLayout title={title} description={describeError(check.error)}>
      <div className="grid gap-4">
        <Button size="lg" disabled={check.isFetching} onClick={() => void check.refetch()}>
          <RefreshCwIcon />
          Réessayer
        </Button>
        <ButtonLink variant="outline" size="lg" to="/">
          J’ai déjà un compte
        </ButtonLink>
      </div>
    </WelcomeLayout>
  );
}
