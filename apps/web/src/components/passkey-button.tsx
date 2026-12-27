import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FingerprintIcon } from 'lucide-react';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { signInWithPasskey } from '@/lib/passkeys';
import { setSession } from '@/lib/session';

/** Signs in with a passkey of this device, without typing anything. */
export function PasskeyButton() {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: signInWithPasskey,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });
  return (
    <div className="grid gap-4">
      {error && <FormError>{describeError(error)}</FormError>}
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={isPending}
        onClick={() => {
          mutate();
        }}
      >
        <FingerprintIcon />
        Continuer avec une passkey
      </Button>
    </div>
  );
}
