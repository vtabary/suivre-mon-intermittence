import { DownloadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Page } from '@/layout/page';
import { install, useInstallState } from '@/lib/install';

/** Offers to open the application from the device, in a window of its own. */
export function InstallPage() {
  const state = useInstallState();
  return (
    <Page title="Installer l’application">
      <div className="grid max-w-prose gap-5">
        <p>
          Elle s’ouvre alors depuis une icône de cet appareil, sans la barre du navigateur. Une
          connexion au serveur reste nécessaire.
        </p>
        {(state === 'installed' || state === 'running') && (
          <p role="status">Application installée. Ouvrez-la depuis son icône.</p>
        )}
        {state === 'ready' && (
          <Button size="lg" className="justify-self-start" onClick={() => void install()}>
            <DownloadIcon />
            Installer
          </Button>
        )}
        {state === 'insecure' && (
          <p>
            Impossible à cette adresse : les navigateurs exigent le HTTPS. L’administrateur du
            serveur peut le mettre en place.
          </p>
        )}
        {state === 'manual' && (
          <ul className="grid list-disc gap-2 pl-5">
            <li>
              <strong>iPhone et iPad :</strong> bouton de partage, puis « Sur l’écran d’accueil ».
            </li>
            <li>
              <strong>Android :</strong> menu du navigateur, puis « Installer » ou « Ajouter à
              l’écran d’accueil ». Si rien n’est proposé, l’application est déjà installée, ou ce
              navigateur ne le permet pas.
            </li>
          </ul>
        )}
      </div>
    </Page>
  );
}
