import { write } from './layout.ts';
import type { Message } from './mailer.ts';

// The server is often set to UTC, unlike the people who read the messages.
const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
});

export const invitationMessage = (link: string, expiresAt: Date) =>
  write({
    subject: 'Votre invitation à Suivre mon intermittence',
    before: ['Voici une invitation à créer un compte, pour suivre vos cachets et vos heures :'],
    action: { label: 'Créer mon compte', url: link },
    after: [
      `Ce lien ne sert qu’une fois et expire le ${dateFormat.format(expiresAt)}. Il est personnel : ne le transmettez pas.`,
      'Si vous n’attendiez pas cette invitation, ignorez ce message.',
    ],
  });

export const confirmationMessage = (link: string) =>
  write({
    subject: 'Confirmez votre adresse e-mail',
    before: [
      'Un compte utilise cette adresse. Pour la confirmer, ouvrez ce lien et connectez-vous :',
    ],
    action: { label: 'Confirmer mon adresse', url: link },
    after: [
      'Cette confirmation est nécessaire pour utiliser l’application, et pour choisir vous-même un nouveau mot de passe en cas d’oubli. Ce lien expire dans 24 heures.',
      'Si ce compte n’est pas le vôtre, ignorez ce message.',
    ],
  });

export const passwordResetMessage = (link: string) =>
  write({
    subject: 'Choisissez un nouveau mot de passe',
    before: [
      'Une demande de nouveau mot de passe a été faite pour votre compte. Pour le choisir, ouvrez ce lien :',
    ],
    action: { label: 'Choisir un mot de passe', url: link },
    after: [
      'Ce lien ne sert qu’une fois et expire dans une heure.',
      'Si vous n’avez rien demandé, ignorez ce message : votre mot de passe ne change pas.',
    ],
  });

export const passwordChangedMessage = (publicUrl: string) =>
  write({
    subject: 'Votre mot de passe a été changé',
    before: [
      'Le mot de passe de votre compte vient d’être changé, et vos autres appareils ont été déconnectés.',
      'Si c’est bien vous, vous n’avez rien à faire.',
      'Sinon, choisissez tout de suite un nouveau mot de passe avec « Mot de passe oublié ? » sur l’écran de connexion, puis prévenez l’administrateur :',
    ],
    action: { label: 'Ouvrir l’application', url: publicUrl },
  });

export const emailChangeMessage = (link: string) =>
  write({
    subject: 'Confirmez votre nouvelle adresse e-mail',
    before: [
      'Une personne souhaite utiliser cette adresse pour son compte. Si c’est vous, ouvrez ce lien et connectez-vous avec votre adresse actuelle :',
    ],
    action: { label: 'Changer mon adresse', url: link },
    after: [
      'Votre adresse ne change qu’après cette confirmation. Ce lien expire dans 24 heures.',
      'Si vous n’avez rien demandé, ignorez ce message.',
    ],
  });

export const emailChangedMessage = (publicUrl: string) =>
  write({
    subject: 'L’adresse e-mail de votre compte a été changée',
    before: [
      'Votre compte utilise maintenant une autre adresse. Celle-ci ne permet plus de se connecter et ne recevra plus de message.',
      'Si c’est bien vous, vous n’avez rien à faire.',
      'Sinon, prévenez tout de suite l’administrateur, qui peut désactiver le compte :',
    ],
    action: { label: 'Ouvrir l’application', url: publicUrl },
  });

export const testMessage = (): Message => ({
  ...write({
    subject: 'Message d’essai',
    before: [
      'L’envoi d’e-mails fonctionne : ce message a été demandé depuis la page « Administration ».',
    ],
  }),
  hasNoSecret: true,
});
