import {
  legalNoticeBlockMaxLength,
  legalNoticeLineMaxLength,
  legalNoticeSchema,
  legalNoticeTextMaxLength,
  type LegalNotice,
} from '@smi/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SaveIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Field, FormError, readField, TextField } from '@/components/form';
import type { Close } from '@/components/form-drawer';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';
import { legalNoticeQuery, updateLegalNotice } from '@/lib/legal-notice';

interface LegalNoticeFormProps {
  notice: LegalNotice;
  onClose: Close;
}

export function LegalNoticeForm({ notice, onClose }: LegalNoticeFormProps) {
  const client = useQueryClient();
  const [invalid, setInvalid] = useState(false);
  const { mutate, isPending, error } = useMutation({
    mutationFn: updateLegalNotice,
    onSuccess: async (saved) => {
      client.setQueryData(legalNoticeQuery.queryKey, saved);
      await onClose();
    },
  });

  const line = (name: keyof LegalNotice) => ({
    name,
    required: false,
    autoComplete: 'off',
    maxLength: legalNoticeLineMaxLength,
    defaultValue: notice[name],
  });
  const block = (name: keyof LegalNotice, maxLength = legalNoticeBlockMaxLength) => ({
    name,
    maxLength,
    defaultValue: notice[name],
  });

  return (
    <form
      className="grid max-w-md gap-8"
      aria-label="Modifier les mentions légales"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const names = Object.keys(legalNoticeSchema.shape);
        const values = legalNoticeSchema.safeParse(
          Object.fromEntries(names.map((name) => [name, readField(form, name)])),
        );
        setInvalid(!values.success);
        if (values.success) mutate(values.data);
      }}
    >
      <p className="text-sm">
        <strong>Tout ce qui est saisi ici est public.</strong> Tous les champs sont facultatifs : la
        page n’affiche pas ceux qui sont vides. Ce qu’il faut indiquer dépend de votre situation. En
        France, un éditeur non professionnel peut ne publier que les coordonnées de son hébergeur,
        si celui-ci connaît son identité (article 1-1 de la loi du 21 juin 2004).
      </p>
      <Group title="Éditeur">
        <Field
          label="Nom de l’éditeur"
          hint="Personne ou organisme qui propose ce service. Pour un organisme, ajoutez sa forme juridique et son numéro SIREN."
          {...line('publisherName')}
        />
        <TextField label="Adresse de l’éditeur" {...block('publisherAddress')} />
        <Field label="E-mail de l’éditeur" {...line('publisherEmail')} type="email" />
        <Field label="Téléphone de l’éditeur" {...line('publisherPhone')} type="tel" />
        <Field
          label="Responsable de la publication"
          hint="Nom de la personne physique qui répond du contenu. Pour un organisme, c’est en général son représentant légal."
          {...line('publicationDirector')}
        />
      </Group>
      <Group title="Hébergeur">
        <Field
          label="Nom de l’hébergeur"
          hint="Entreprise qui fournit le serveur. Si le serveur est chez vous, c’est vous."
          {...line('hostName')}
        />
        <TextField label="Adresse de l’hébergeur" {...block('hostAddress')} />
        <Field label="Téléphone de l’hébergeur" {...line('hostPhone')} type="tel" />
      </Group>
      <Group title="Données personnelles">
        <TextField
          label="Contact pour les données personnelles"
          hint="À qui écrire pour exercer ses droits : nom, adresse ou e-mail, ou délégué à la protection des données. Vide, la page renvoie vers l’e-mail de l’éditeur."
          {...block('privacyContact')}
        />
        <TextField
          label="Informations complémentaires"
          hint="Ce que l’application ne peut pas savoir : durée de conservation des sauvegardes et des journaux, transfert de données hors de l’Union européenne… Texte simple, sans mise en forme."
          {...block('additionalText', legalNoticeTextMaxLength)}
        />
      </Group>
      {invalid && (
        <FormError>
          Certaines informations sont incorrectes. Vérifiez l’adresse e-mail de l’éditeur.
        </FormError>
      )}
      {!invalid && error && <FormError>{describeError(error)}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          <SaveIcon />
          Enregistrer
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => void onClose()}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-5">
      <legend className="mb-4 font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}
