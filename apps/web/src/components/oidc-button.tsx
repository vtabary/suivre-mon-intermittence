import type { SignInOptions } from '@smi/schemas';
import { useMutation } from '@tanstack/react-query';
import { LogInIcon } from 'lucide-react';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { signInWithOidc } from '@/lib/oidc';

interface OidcButtonProps {
  provider: NonNullable<SignInOptions['oidc']>;
  invitationToken?: string;
}

/** Opens the provider, which then sends the browser back to the application. */
export function OidcButton({ provider, invitationToken }: OidcButtonProps) {
  const { mutate, isPending, error } = useMutation({ mutationFn: signInWithOidc });
  return (
    <div className="grid gap-4">
      {error && <FormError>{describeError(error)}</FormError>}
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={isPending}
        onClick={() => {
          mutate({ provider: provider.providerId, invitationToken });
        }}
      >
        <LogInIcon />
        Continuer avec {provider.label}
      </Button>
    </div>
  );
}
