import { REQUIRED_HOURS } from '@smi/rules';
import { Link } from 'react-router';
import { ExternalLink, Section } from '@/components/text-section';
import { Page } from '@/layout/page';
import { legalNoticePath } from '@/lib/legal-notice';

const sourceUrl = 'https://github.com/vtabary/suivre-mon-intermittence';

export function AboutPage() {
  return (
    <Page title="À propos">
      <div className="grid gap-6">
        <Section title="L’application">
          <p>
            Suivre mon intermittence aide les artistes et les techniciens du spectacle à suivre
            leurs contrats, leurs paiements et leurs heures, jusqu’aux {REQUIRED_HOURS} h exigées
            pour ouvrir un droit.
          </p>
          <p>
            Elle est encore en cours de développement : des fonctions manquent, d’autres peuvent
            changer, et des erreurs sont possibles. Gardez une copie de vos contrats ailleurs.
          </p>
        </Section>
        <Section title="Des calculs à titre indicatif">
          <p>
            Les résultats ne sont pas validés par les services de France Travail : seul France
            Travail fait foi. Cette application n’a aucun lien avec cet organisme.
          </p>
        </Section>
        <Section title="Vos données">
          <p>
            Dans l’application, vous seul voyez vos contrats, vos employeurs et vos droits.
            L’administrateur voit votre adresse e-mail, mais pas ces données.
          </p>
          <p>
            Elles ne sont toutefois pas chiffrées dans la base : la personne qui gère le serveur
            peut techniquement les lire.
          </p>
          <p>
            Les données enregistrées, vos droits et les coordonnées des responsables sont dans les{' '}
            <Link to={legalNoticePath} className="underline underline-offset-4">
              mentions légales et la politique de confidentialité
            </Link>
            .
          </p>
        </Section>
        <Section title="Code source">
          <p>
            Le code et la documentation sont sur{' '}
            <ExternalLink href={sourceUrl}>GitHub</ExternalLink>. Vous pouvez aussi y{' '}
            <ExternalLink href={`${sourceUrl}/issues`}>signaler un problème</ExternalLink>, sans y
            écrire d’informations personnelles : ces messages peuvent être publics.
          </p>
          <p>
            L’application a été développée par Vincent Tabary, avec l’assistance de{' '}
            <ExternalLink href="https://claude.com/claude-code">Claude Code</ExternalLink>, une
            intelligence artificielle d’Anthropic. Son auteur a dirigé ce travail, fait les choix de
            conception et validé les changements.
          </p>
        </Section>
        <Section title="Licence">
          <p>Copyright © 2026 Vincent Tabary.</p>
          <p>
            L’application est un logiciel libre, sous licence{' '}
            <ExternalLink href="https://www.gnu.org/licenses/agpl-3.0.html">
              GNU AGPL, version 3
            </ExternalLink>
            . Vous pouvez l’utiliser, la modifier et la redistribuer, même à des fins commerciales,
            à condition de conserver la mention de son auteur. Si vous distribuez une version
            modifiée, ou la proposez en ligne, vous devez signaler vos modifications et en fournir
            le code source sous la même licence.
          </p>
          <p>Elle est fournie sans aucune garantie.</p>
        </Section>
      </div>
    </Page>
  );
}
