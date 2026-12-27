import { HouseIcon } from 'lucide-react';
import { ButtonLink } from '@/components/button-link';
import { Page } from '@/layout/page';

export function NotFoundPage() {
  return (
    <Page title="Page introuvable">
      <p className="mb-6">Cette adresse ne correspond à aucune page.</p>
      <ButtonLink to="/">
        <HouseIcon />
        Retour à l’accueil
      </ButtonLink>
    </Page>
  );
}
