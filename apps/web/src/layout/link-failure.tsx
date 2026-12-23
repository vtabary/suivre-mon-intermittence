import type { UseQueryResult } from '@tanstack/react-query';
import { Link } from 'react-router';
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
          Réessayer
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link to="/">J’ai déjà un compte</Link>
        </Button>
      </div>
    </WelcomeLayout>
  );
}
