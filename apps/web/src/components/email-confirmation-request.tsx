import { useMutation } from '@tanstack/react-query';
import { MailIcon } from 'lucide-react';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { requestEmailConfirmation } from '@/lib/account';
import { describeError } from '@/lib/api';

/** Sends another link that confirms the address, and tells whether it left. */
export function EmailConfirmationRequest({ email }: { email: string }) {
  const { mutate, isPending, isSuccess, error } = useMutation({
    mutationFn: requestEmailConfirmation,
  });
  return (
    <>
      {error && <FormError>{describeError(error)}</FormError>}
      {isSuccess && (
        <p role="status" className="text-sm">
          Lien envoyé. S’il n’arrive pas, regardez dans les indésirables.
        </p>
      )}
      <Button
        variant="outline"
        size="lg"
        disabled={isPending}
        onClick={() => {
          mutate(email);
        }}
      >
        <MailIcon />
        {isPending ? 'Envoi en cours…' : 'Recevoir un lien'}
      </Button>
    </>
  );
}
