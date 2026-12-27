import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCwIcon, ShieldCheckIcon, ShieldOffIcon } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { CopyField } from '@/components/copy-field';
import { Field, FormError, readField } from '@/components/form';
import { PasswordPrompt } from '@/components/password-prompt';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { openSessionsQuery, signInMethodsQuery } from '@/lib/account';
import { describeError } from '@/lib/api';
import {
  disableTwoFactor,
  enterTwoFactorCode,
  prepareTwoFactor,
  renewBackupCodes,
  type TwoFactorSetup,
} from '@/lib/two-factor';

/** Step in progress. The secrets it holds are lost once the page is closed. */
type Step =
  | { name: 'idle' }
  | { name: 'password'; purpose: Purpose }
  | ({ name: 'application' } & TwoFactorSetup)
  | { name: 'codes'; backupCodes: string[] };

type Purpose = 'enable' | 'renew' | 'disable';

const actions: Record<Purpose, string> = {
  enable: 'Continuer',
  renew: 'Remplacer les codes',
  disable: 'Désactiver la double authentification',
};

/** Authenticator application asked for after the password. */
export function TwoFactorCard() {
  const client = useQueryClient();
  const { data: methods } = useQuery(signInMethodsQuery);
  const [step, setStep] = useState<Step>({ name: 'idle' });
  const refresh = () =>
    Promise.all(
      // The library also replaces the session.
      [signInMethodsQuery, openSessionsQuery].map(({ queryKey }) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
  const confirmation = useMutation({
    mutationFn: async ({
      purpose,
      password,
    }: {
      purpose: Purpose;
      password: string;
    }): Promise<Step> => {
      if (purpose === 'enable')
        return { name: 'application', ...(await prepareTwoFactor(password)) };
      if (purpose === 'renew') {
        const { backupCodes } = await renewBackupCodes(password);
        return { name: 'codes', backupCodes };
      }
      await disableTwoFactor(password);
      return { name: 'idle' };
    },
    onSuccess: setStep,
    onSettled: refresh,
  });
  const activation = useMutation({
    mutationFn: (sent: { code: string; backupCodes: string[] }) =>
      enterTwoFactorCode({ kind: 'app', code: sent.code }),
    onSuccess: (_, { backupCodes }) => {
      setStep({ name: 'codes', backupCodes });
    },
    onSettled: refresh,
  });

  // The identity provider is the one that asks for a code, if it wants to.
  if (!methods?.password) return null;
  const { twoFactor } = methods;

  const ask = (purpose: Purpose) => {
    confirmation.reset();
    activation.reset();
    setStep({ name: 'password', purpose });
  };
  const stop = () => {
    setStep({ name: 'idle' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Double authentification</h2>
        </CardTitle>
        <CardDescription>
          {twoFactor
            ? 'Activée : après votre mot de passe, un code de votre application d’authentification est demandé.'
            : 'Après votre mot de passe, demande un code affiché par une application d’authentification de votre téléphone.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid justify-items-start gap-4">
        {step.name === 'idle' && !twoFactor && (
          <Button
            size="lg"
            onClick={() => {
              ask('enable');
            }}
          >
            <ShieldCheckIcon />
            Activer
          </Button>
        )}
        {step.name === 'idle' && twoFactor && (
          <>
            <p className="text-sm">
              Codes de secours restants : {twoFactor.backupCodesLeft}.
              {twoFactor.backupCodesLeft < 3 && ' Remplacez-les avant d’en manquer.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  ask('renew');
                }}
              >
                <RefreshCwIcon />
                Remplacer les codes de secours
              </Button>
              <Button
                variant="destructive"
                size="lg"
                onClick={() => {
                  ask('disable');
                }}
              >
                <ShieldOffIcon />
                Désactiver
              </Button>
            </div>
          </>
        )}
        {step.name === 'password' && (
          <PasswordPrompt
            key={step.purpose}
            action={actions[step.purpose]}
            isDestructive={step.purpose === 'disable'}
            isPending={confirmation.isPending}
            error={confirmation.error && describeError(confirmation.error)}
            onSubmit={(password) => {
              confirmation.mutate({ purpose: step.purpose, password });
            }}
            onCancel={stop}
          />
        )}
        {step.name === 'application' && (
          <Application
            setup={step}
            isPending={activation.isPending}
            error={activation.error}
            onSubmit={(code) => {
              activation.mutate({ code, backupCodes: step.backupCodes });
            }}
            onCancel={stop}
          />
        )}
        {step.name === 'codes' && <Codes backupCodes={step.backupCodes} onClose={stop} />}
      </CardContent>
    </Card>
  );
}

interface ApplicationProps {
  setup: TwoFactorSetup;
  isPending: boolean;
  error: Error | null;
  onSubmit: (code: string) => void;
  onCancel: () => void;
}

/** Links the authenticator application, then checks that it works. */
function Application({ setup, isPending, error, onSubmit, onCancel }: ApplicationProps) {
  return (
    <form
      className="grid w-full max-w-md gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(readField(event.currentTarget, 'code'));
      }}
    >
      <p className="text-sm">
        Scannez ce QR code avec votre application d’authentification. Si elle est sur cet appareil,{' '}
        <a href={setup.uri} className="underline underline-offset-4">
          ouvrez-la directement
        </a>{' '}
        ou copiez la clé.
      </p>
      <QRCodeSVG
        value={setup.uri}
        size={192}
        marginSize={4}
        title="QR code à scanner"
        className="rounded-md"
      />
      <CopyField label="Clé" value={setup.key} />
      <Field
        label="Code affiché par l’application"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={10}
      />
      {error && <FormError>{describeError(error)}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          <ShieldCheckIcon />
          Vérifier et activer
        </Button>
        <Button type="button" variant="outline" size="lg" disabled={isPending} onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

function Codes({ backupCodes, onClose }: { backupCodes: string[]; onClose: () => void }) {
  return (
    <div className="grid w-full max-w-md gap-4">
      <p role="status" className="text-sm">
        <strong>Notez vos codes de secours maintenant : ils ne seront plus affichés.</strong> Chacun
        remplace une fois le code de l’application, si vous perdez votre téléphone. Gardez-les
        ailleurs que sur celui-ci.
      </p>
      <ul
        aria-label="Codes de secours"
        className="grid grid-cols-2 gap-2 rounded-md border p-4 font-mono text-sm"
      >
        {backupCodes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <CopyField label="Tous les codes" value={backupCodes.join(' ')} />
      <Button size="lg" className="justify-self-start" onClick={onClose}>
        J’ai noté mes codes
      </Button>
    </div>
  );
}
