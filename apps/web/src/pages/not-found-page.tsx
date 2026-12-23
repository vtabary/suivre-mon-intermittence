import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Page } from '@/layout/page';

export function NotFoundPage() {
  return (
    <Page title="Page introuvable">
      <p className="mb-6">Cette adresse ne correspond à aucune page.</p>
      <Button asChild>
        <Link to="/">Retour à l’accueil</Link>
      </Button>
    </Page>
  );
}
