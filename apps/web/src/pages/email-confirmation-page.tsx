import { EmailLink } from '@/components/email-link';
import { Page } from '@/layout/page';

/** Opened once signed in, from a link received by e-mail. */
export function EmailConfirmationPage() {
  return (
    <Page title="Adresse e-mail">
      <EmailLink />
    </Page>
  );
}
