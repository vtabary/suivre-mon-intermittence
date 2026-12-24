import { useMutation, useQueryClient } from '@tanstack/react-query';
import { NewAccountForm } from '@/components/new-account-form';
import { WelcomeLayout } from '@/layout/welcome-layout';
import { setSession, signInOptionsQuery, signUp } from '@/lib/session';

/** First launch: creates the account of the administrator. */
export function SetupPage() {
  const client = useQueryClient();
  const { mutate, isPending, error } = useMutation({
    mutationFn: signUp,
    onSuccess: (state) => {
      setSession(client, state);
    },
    // Someone else can have been faster: the sign-in form then replaces this one.
    onSettled: () => client.invalidateQueries({ queryKey: signInOptionsQuery.queryKey }),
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
