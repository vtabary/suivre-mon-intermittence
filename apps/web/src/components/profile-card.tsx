import { birthDateMin, profileSchema } from '@smi/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Field, FormError, RadioField, readField, SwitchField } from '@/components/form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { describeError } from '@/lib/api';
import { profileQuery, updateProfile } from '@/lib/profile';

const unknownAnnexe = 'unknown';

function readProfile(form: HTMLFormElement) {
  const annexe = readField(form, 'usualAnnexe');
  return profileSchema.safeParse({
    birthDate: readField(form, 'birthDate') || null,
    usualAnnexe: annexe === unknownAnnexe ? null : Number(annexe),
    alsaceMoselle: readField(form, 'alsaceMoselle') !== '',
    csgRate: readField(form, 'csgRate'),
  });
}

/** What the calculations need to know about the person. */
export function ProfileCard() {
  const client = useQueryClient();
  const { data: profile, error: loadingError } = useQuery(profileQuery);
  const [invalid, setInvalid] = useState(false);
  const { mutate, reset, isPending, isSuccess, error } = useMutation({
    mutationFn: updateProfile,
    onSuccess: (saved) => {
      client.setQueryData(profileQuery.queryKey, saved);
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Profil</h2>
        </CardTitle>
        <CardDescription>
          Ces informations serviront à calculer vos heures et votre allocation. Vous seul les voyez
          dans l’application.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!profile && loadingError && <FormError>{describeError(loadingError)}</FormError>}
        {profile && (
          <form
            className="grid max-w-md gap-6"
            // The message would otherwise seem to include the changes made after it.
            onChange={() => {
              if (isSuccess) reset();
            }}
            onSubmit={(event) => {
              event.preventDefault();
              const values = readProfile(event.currentTarget);
              setInvalid(!values.success);
              if (values.success) mutate(values.data);
            }}
          >
            <Field
              label="Date de naissance (facultatif)"
              name="birthDate"
              type="date"
              required={false}
              autoComplete="bday"
              min={birthDateMin}
              max={new Date().toISOString().slice(0, 10)}
              defaultValue={profile.birthDate ?? ''}
              hint="À partir de 50 ans, davantage d’heures d’enseignement sont prises en compte."
            />
            <RadioField
              label="Annexe habituelle"
              name="usualAnnexe"
              defaultValue={String(profile.usualAnnexe ?? unknownAnnexe)}
              options={[
                ['10', 'Annexe 10 (artistes)'],
                ['8', 'Annexe 8 (ouvriers et techniciens)'],
                [unknownAnnexe, 'Non précisée'],
              ]}
            />
            <RadioField
              label="CSG sur l’allocation"
              name="csgRate"
              defaultValue={profile.csgRate}
              options={[
                ['standard', 'Taux plein (6,2 %)'],
                ['reduced', 'Taux réduit (3,8 %)'],
                ['exempt', 'Exonération'],
              ]}
              hint={
                <>
                  Le taux dépend du « revenu fiscal de référence » et du nombre de parts de votre
                  foyer. Pour 2026, regardez l’avis d’impôt reçu en 2025. Avec une part :
                  exonération jusqu’à 13 048 €, taux réduit jusqu’à 17 057 €, taux plein au-delà. Le
                  taux réduit est conservé la première année de dépassement.{' '}
                  <a
                    href="https://www.service-public.gouv.fr/particuliers/vosdroits/F2971"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4"
                  >
                    Seuils pour les autres foyers (Service-Public)
                  </a>
                  . En cas de doute, gardez le taux plein : l’allocation nette ne sera pas
                  surestimée.
                </>
              }
            />
            <SwitchField
              label="Régime local d’Alsace-Moselle"
              name="alsaceMoselle"
              defaultChecked={profile.alsaceMoselle}
              hint="Une cotisation d’assurance maladie supplémentaire est retenue sur l’allocation."
            />
            {invalid && <FormError>La date de naissance n’est pas valide.</FormError>}
            {!invalid && error && <FormError>{describeError(error)}</FormError>}
            {!invalid && isSuccess && <p role="status">Profil enregistré.</p>}
            <Button type="submit" size="lg" disabled={isPending} className="justify-self-start">
              Enregistrer le profil
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
