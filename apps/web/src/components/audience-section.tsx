import { SwitchField } from '@/components/form';
import { Section } from '@/components/text-section';
import { browserRefusesAudience, setAudienceAllowed, useAudienceAllowed } from '@/lib/audience';

/** What Matomo receives, and the choice not to be counted. */
export function AudienceSection({ endpoint }: { endpoint: string }) {
  const allowed = useAudienceAllowed();
  return (
    <Section title="Mesure d’audience">
      <p>
        Cette instance compte les pages ouvertes avec le logiciel libre Matomo, installé sur{' '}
        <strong>{new URL(endpoint).host}</strong>, pour savoir quelles pages servent.
      </p>
      <ul className="grid list-disc gap-2 pl-5">
        <li>
          Matomo reçoit le type de page ouverte (par exemple « un contrat », sans dire lequel),
          l’heure, votre adresse IP et des informations techniques sur votre navigateur.
        </li>
        <li>
          Il ne reçoit ni votre adresse e-mail, ni l’identifiant de votre compte, ni ce que vous
          saisissez.
        </li>
        <li>Aucun cookie n’est utilisé pour cette mesure.</li>
        <li>
          La durée de conservation et le masquage des adresses IP dépendent du réglage de Matomo par
          l’éditeur.
        </li>
      </ul>
      {browserRefusesAudience() ? (
        <p>
          Votre navigateur demande aux sites de ne pas vous suivre : vos visites ne sont pas
          comptées.
        </p>
      ) : (
        <SwitchField
          label="Compter mes visites"
          hint="Désactivé, plus rien n’est envoyé à Matomo depuis ce navigateur. Ce choix est gardé sur cet appareil : il est à refaire sur les autres, ou si vous effacez les données du navigateur."
          checked={allowed}
          onCheckedChange={setAudienceAllowed}
        />
      )}
    </Section>
  );
}
