import { useMutation } from '@tanstack/react-query';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { signInWithOidc } from '@/lib/oidc';

interface OidcButtonProps {
  /** Name of the provider. */
  label: string;
  invitationToken?: string;
  variant?: 'default' | 'outline';
}

/** Opens the provider, which then sends the browser back to the application. */
export function OidcButton({ label, invitationToken, variant = 'default' }: OidcButtonProps) {
  const { mutate, isPending, error } = useMutation({ mutationFn: signInWithOidc });
  return (
    <div className="grid gap-4">
      {error && <FormError>{describeError(error)}</FormError>}
      <Button
        type="button"
        variant={variant}
        size="lg"
        disabled={isPending}
        onClick={() => {
          mutate(invitationToken === undefined ? {} : { invitationToken });
        }}
      >
        Continuer avec {label}
      </Button>
    </div>
  );
}
