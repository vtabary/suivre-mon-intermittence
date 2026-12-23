import { passwordMaxLength, passwordMinLength } from '@smi/schemas';
import { Field, readField } from '@/components/form';

/** New password, typed twice. */
export function NewPasswordFields({ label }: { label: string }) {
  const rules = {
    type: 'password',
    autoComplete: 'new-password',
    minLength: passwordMinLength,
    maxLength: passwordMaxLength,
  };
  return (
    <>
      <Field
        label={label}
        name="newPassword"
        hint={`Au moins ${String(passwordMinLength)} caractères. Une phrase convient très bien.`}
        {...rules}
      />
      <Field label="Confirmer le mot de passe" name="confirmation" {...rules} />
    </>
  );
}

/** Returns the new password, or undefined when both fields differ. */
export function readNewPassword(form: HTMLFormElement): string | undefined {
  const password = readField(form, 'newPassword');
  return password === readField(form, 'confirmation') ? password : undefined;
}

export const passwordMismatch = 'Les deux mots de passe sont différents.';
