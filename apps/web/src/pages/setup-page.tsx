import { useMutation, useQueryClient } from '@tanstack/react-query';
import { NewAccountForm } from '@/components/new-account-form';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { setSession, setUp } from '@/lib/session';

/** First launch: creates the account of the administrator. */
export function SetupPage() {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: setUp,
    onSuccess: (state) => {
      setSession(client, state);
    },
  });

  return (
    <WelcomeLayout
      title="Bienvenue"
      description="Créez le premier compte. Il administrera cette installation."
    >
      <NewAccountForm isPending={isPending} error={error} onSubmit={mutate} />
    </WelcomeLayout>
  );
}
