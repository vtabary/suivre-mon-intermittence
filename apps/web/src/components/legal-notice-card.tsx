import { useQuery } from '@tanstack/react-query';
import { PencilIcon } from 'lucide-react';
import { ButtonLink } from '@/components/button-link';
import { FormError } from '@/components/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { describeError } from '@/lib/api';
import {
  legalNoticeFormPath,
  legalNoticePath,
  legalNoticeQuery,
  legalNoticeTitle,
  missingInformation,
} from '@/lib/legal-notice';

/** Tells the administrator what the public page still lacks. */
export function LegalNoticeCard() {
  const { data: notice, error } = useQuery(legalNoticeQuery);
  const missing = notice && missingInformation(notice);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{legalNoticeTitle}</h2>
        </CardTitle>
        <CardDescription>
          Cette page est publique : elle se lit sans compte, depuis l’écran de connexion. Le texte
          sur les données personnelles est déjà rédigé ; il reste à indiquer qui gère ce serveur.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        {!notice && error && <FormError>{describeError(error)}</FormError>}
        {missing && (
          <p>
            {missing.length > 0
              ? `Non renseigné : ${missing.join(', ')}.`
              : 'Toutes les informations sont renseignées.'}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <ButtonLink variant="outline" size="lg" to={legalNoticeFormPath} preventScrollReset>
            <PencilIcon />
            Modifier les mentions légales
          </ButtonLink>
          <ButtonLink variant="outline" size="lg" to={legalNoticePath}>
            Voir la page
          </ButtonLink>
        </div>
      </CardContent>
    </Card>
  );
}
