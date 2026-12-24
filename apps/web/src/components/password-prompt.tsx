import { Field, FormError, readField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { useAccount } from '@/lib/session';

interface PasswordPromptProps {
  /** What the button does. */
  action: string;
  /** False for an account without a password, which only confirms. */
  hasPassword?: boolean;
  isPending: boolean;
  error: string | null;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

/** Asks for the password again before a sensitive change. */
export function PasswordPrompt({
  action,
  hasPassword = true,
  isPending,
  error,
  onSubmit,
  onCancel,
}: PasswordPromptProps) {
  const account = useAccount();
  return (
    <form
      className="grid w-full max-w-md gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(readField(event.currentTarget, 'password'));
      }}
    >
      {hasPassword && (
        <>
          {/* Tells password managers which account it is. */}
          <input hidden readOnly autoComplete="username" value={account?.email ?? ''} />
          <Field
            label="Votre mot de passe"
            name="password"
            type="password"
            autoComplete="current-password"
            autoFocus
          />
        </>
      )}
      {error !== null && <FormError>{error}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          {action}
        </Button>
        <Button type="button" variant="outline" size="lg" disabled={isPending} onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
