import { Field } from '@/components/form';
import { NewPasswordFields } from '@/components/new-password-fields';

/** Address and password of a new account. */
export function SignUpFields() {
  return (
    <>
      <Field
        label="Adresse e-mail"
        name="email"
        type="email"
        autoComplete="username"
        hint="Elle sert uniquement à vous connecter : aucun e-mail n’est envoyé."
      />
      <NewPasswordFields label="Mot de passe" />
    </>
  );
}
