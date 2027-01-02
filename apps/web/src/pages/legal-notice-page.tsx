import type { LegalNotice } from '@smi/schemas';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AudienceSection } from '@/components/audience-section';
import { FormError } from '@/components/form';
import { ExternalLink, Section } from '@/components/text-section';
import { Loading } from '@/layout/loading';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { legalNoticeQuery, legalNoticeTitle } from '@/lib/legal-notice';
import { signInOptionsQuery } from '@/lib/session';

/**
 * Who runs this instance, and what it does with personal data. Can be read without a session. The
 * text describes the application: it must follow any change in what is stored or sent.
 */
export function LegalNoticePage() {
  const { data: notice, error } = useQuery(legalNoticeQuery);
  return (
    <Page title={legalNoticeTitle}>
      <div className="grid gap-6">
        {notice ? (
          <Identity notice={notice} />
        ) : error ? (
          <FormError>{describeError(error)}</FormError>
        ) : (
          <Loading />
        )}
        <Privacy />
        {notice && (
          <Section title="Vos droits">
            <Rights notice={notice} />
          </Section>
        )}
        {notice?.additionalText && (
          <Section title="Informations complémentaires">
            <p className="break-words whitespace-pre-line">{notice.additionalText}</p>
          </Section>
        )}
      </div>
    </Page>
  );
}

function Identity({ notice }: { notice: LegalNotice }) {
  const hasPublisher =
    notice.publisherName ||
    notice.publicationDirector ||
    notice.publisherAddress ||
    notice.publisherEmail ||
    notice.publisherPhone;
  const hasHost = notice.hostName || notice.hostPhone || notice.hostAddress;
  return (
    <>
      {hasPublisher && (
        <Section title="Éditeur">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Information name="Nom">{notice.publisherName}</Information>
            <Information name="Responsable de la publication">
              {notice.publicationDirector}
            </Information>
            <Information name="Adresse">{notice.publisherAddress}</Information>
            <Information name="E-mail">
              {notice.publisherEmail && <EmailLink address={notice.publisherEmail} />}
            </Information>
            <Information name="Téléphone">{notice.publisherPhone}</Information>
          </dl>
          <p>
            L’éditeur gère ce serveur. L’application elle-même est un logiciel libre, que son auteur
            met à disposition sans gérer les serveurs où elle est installée.
          </p>
        </Section>
      )}
      {hasHost && (
        <Section title="Hébergeur">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Information name="Nom">{notice.hostName}</Information>
            <Information name="Téléphone">{notice.hostPhone}</Information>
            <Information name="Adresse">{notice.hostAddress}</Information>
          </dl>
        </Section>
      )}
    </>
  );
}

/** Shows nothing when the administrator left it empty. */
function Information({ name, children }: { name: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="grid content-start gap-1">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="break-words whitespace-pre-line">{children}</dd>
    </div>
  );
}

function EmailLink({ address }: { address: string }) {
  return (
    <a href={`mailto:${address}`} className="break-all underline underline-offset-4">
      {address}
    </a>
  );
}

function Privacy() {
  const { data: options } = useQuery(signInOptionsQuery);
  return (
    <>
      <Section title="Données enregistrées">
        <ul className="grid list-disc gap-2 pl-5">
          <li>
            <strong>Compte :</strong> adresse e-mail, empreinte du mot de passe et, si vous les
            utilisez, secret de la double authentification, passkeys et identifiant chez le
            fournisseur d’identité.
          </li>
          <li>
            <strong>Appareils connectés :</strong> navigateur, système et dates de connexion, pour
            que vous puissiez les reconnaître et les déconnecter.
          </li>
          <li>
            <strong>Suivi de votre activité :</strong> profil (date de naissance, taux de CSG,
            régime d’Alsace-Moselle), employeurs, contrats, dates, montants, paiements, absences,
            formations et droits, ainsi que vos réponses à l’assistant de première connexion
            (situation, métier, étape atteinte). C’est vous qui les saisissez.
          </li>
          <li>
            <strong>Invitations :</strong> nom ou note écrits par l’administrateur et, si le lien
            est envoyé par e-mail, adresse de la personne invitée.
          </li>
          <li>
            <strong>Journaux techniques :</strong> adresse IP, date et page demandée, pour la
            sécurité et le dépannage du serveur. L’application ne fixe pas leur durée de
            conservation : elle dépend du réglage du serveur.
          </li>
        </ul>
        <p>
          Les absences pour maladie, maternité ou accident du travail sont des données de santé.
          Leur saisie est facultative : ne les ajoutez que si vous acceptez qu’elles soient
          enregistrées ici. Vous pouvez les supprimer à tout moment.
        </p>
      </Section>
      <Section title="Utilisation des données">
        <p>
          Elles servent uniquement à vous fournir le service que vous demandez en créant un compte :
          calculer vos heures, suivre vos contrats et vos paiements, et protéger votre accès. Elles
          ne servent ni à la publicité, ni à des statistiques
          {options?.matomo && ' (la mesure d’audience, décrite plus bas, ne les utilise pas)'}, et
          l’application ne les transmet pas à France Travail.
        </p>
        <p>
          Les calculs sont donnés à titre indicatif. Aucune décision vous concernant n’est prise
          automatiquement.
        </p>
      </Section>
      <Section title="Accès aux données">
        <ul className="grid list-disc gap-2 pl-5">
          <li>Les autres personnes inscrites ne voient ni votre compte, ni vos données.</li>
          <li>
            L’administrateur voit votre adresse e-mail, mais pas votre suivi dans l’application. La
            base n’étant pas chiffrée, la personne qui gère le serveur peut toutefois techniquement
            tout lire.
          </li>
          <li>L’hébergeur conserve les données sur ses machines pour le compte de l’éditeur.</li>
          <li>
            Si l’envoi d’e-mails est configuré, le service d’envoi reçoit votre adresse et les
            messages liés à votre compte.
          </li>
          <li>
            Si vous vous connectez avec un fournisseur d’identité, celui-ci sait que vous utilisez
            cette application, mais ne reçoit pas les données que vous y saisissez.
          </li>
          {options?.captcha && options.turnstile && (
            <li>
              Quand vous envoyez un formulaire de connexion, d’inscription ou de mot de passe
              oublié, Cloudflare Turnstile vérifie que vous n’êtes pas un robot. Cloudflare reçoit
              votre adresse IP et des informations techniques sur votre navigateur, mais ni votre
              adresse e-mail, ni votre mot de passe. Voir sa{' '}
              <ExternalLink href="https://www.cloudflare.com/turnstile-privacy-policy/">
                politique de confidentialité
              </ExternalLink>
              .
            </li>
          )}
        </ul>
      </Section>
      <Section title="Durée de conservation">
        <ul className="grid list-disc gap-2 pl-5">
          <li>
            Votre compte et vos données sont gardés jusqu’à ce que vous les supprimiez. Un compte
            désactivé par l’administrateur garde ses données.
          </li>
          <li>
            La suppression du compte, depuis les réglages, efface aussitôt toutes ses données. Le
            compte administrateur ne peut pas être supprimé de cette façon.
          </li>
          <li>Un appareil est déconnecté après 30 jours sans utilisation.</li>
          <li>
            Les sauvegardes du serveur, s’il y en a, peuvent contenir des données supprimées jusqu’à
            leur propre effacement.
          </li>
        </ul>
      </Section>
      {options?.matomo && <AudienceSection endpoint={options.matomo.endpoint} />}
      <Section title="Cookies">
        <p>
          L’application n’utilise que des cookies indispensables à la connexion : un pour rester
          connecté, et d’autres, temporaires, pendant une connexion avec un code, une passkey ou un
          fournisseur d’identité. Le thème choisi est gardé dans votre navigateur, ainsi que la page
          affichée quand le serveur est injoignable.{' '}
          {options?.matomo
            ? 'Votre refus d’être compté dans la mesure d’audience l’est aussi. Il n’y a pas de traceur publicitaire.'
            : 'Il n’y a ni mesure d’audience, ni traceur publicitaire : votre accord n’est donc pas demandé.'}
        </p>
      </Section>
    </>
  );
}

function Rights({ notice: { privacyContact, publisherEmail } }: { notice: LegalNotice }) {
  return (
    <>
      <p>
        Vous pouvez demander l’accès à vos données, leur rectification, leur effacement, leur copie
        dans un format réutilisable ou la limitation de leur utilisation, et vous opposer à celle-ci
        ou retirer votre accord.
      </p>
      <p>
        Vous pouvez faire une partie de ces démarches vous-même dans l’application : modifier et
        supprimer vos saisies, exporter vos dates en CSV et supprimer votre compte.
      </p>
      {(privacyContact || publisherEmail) && (
        <dl>
          <Information name="Pour les autres demandes, écrire à">
            {privacyContact || <EmailLink address={publisherEmail} />}
          </Information>
        </dl>
      )}
      <p>
        Si la réponse ne vous convient pas, vous pouvez{' '}
        <ExternalLink href="https://www.cnil.fr/fr/plaintes">
          adresser une réclamation à la CNIL
        </ExternalLink>
        .
      </p>
    </>
  );
}
