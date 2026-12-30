import { useQuery } from '@tanstack/react-query';
import { EmailForm } from '@/components/email-form';
import { FormError } from '@/components/form';
import { FormDrawer } from '@/components/form-drawer';
import { Loading } from '@/layout/loading';
import { signInMethodsQuery } from '@/lib/account';
import { describeError } from '@/lib/api';
import { settingsPath, signInOptionsQuery } from '@/lib/session';

/** Changes the address of the account, over the settings. */
export function EmailDrawer() {
  const { data: methods, error: methodsError } = useQuery(signInMethodsQuery);
  const { data: options, error: optionsError } = useQuery(signInOptionsQuery);
  const error = methodsError ?? optionsError;
  return (
    <FormDrawer title="Modifier l’adresse e-mail" parent={settingsPath}>
      {(close) => {
        if (methods && options) {
          return (
            <EmailForm
              hasPassword={methods.password}
              emailEnabled={options.emailEnabled}
              onClose={close}
            />
          );
        }
        return error ? <FormError>{describeError(error)}</FormError> : <Loading />;
      }}
    </FormDrawer>
  );
}
