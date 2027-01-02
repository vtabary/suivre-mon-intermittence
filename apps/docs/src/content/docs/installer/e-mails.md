---
title: Envoi d’e-mails (SMTP)
description: Configurer un serveur d’envoi pour les invitations et les mots de passe oubliés.
---

Facultatif : sans ces réglages, tout fonctionne avec des liens à transmettre soi-même. Dans le fichier `.env`, renseigner `SMI_PUBLIC_URL` et ces variables, puis relancer `docker compose up --detach` :

| Variable | Défaut | Effet |
|---|---|---|
| `SMI_SMTP_HOST` | aucun | nom du serveur d'envoi ; obligatoire |
| `SMI_SMTP_FROM` | aucun | adresse de l'expéditeur, que le serveur doit accepter ; obligatoire |
| `SMI_SMTP_USER`, `SMI_SMTP_PASSWORD` | aucun | identifiant et mot de passe ; à omettre tous les deux si le serveur n'en demande pas |
| `SMI_SMTP_SECURITY` | `starttls` | chiffrement : `starttls` (exigé après la connexion), `tls` (dès le début) ou `none` |
| `SMI_SMTP_PORT` | selon le chiffrement | `587` pour `starttls`, `465` pour `tls`, `25` pour `none` |

Avec `none`, les messages, leurs liens et le mot de passe circulent en clair : à réserver à un serveur situé sur la même machine ou sur un réseau de confiance.

La page « Administration » affiche ces réglages, sauf le mot de passe, et permet de s'envoyer un message d'essai. En cas d'échec, la raison est dans les journaux (`docker compose logs`).

## Messages envoyés

L'application envoie :

- **les invitations** pour lesquelles une adresse est indiquée ;
- **un lien de confirmation** à la création d'un compte. Il est valable 24 heures et ne fonctionne qu'une fois connecté à ce compte : la personne qui recevrait le lien par erreur ne peut rien en faire. S'inscrire avec l'adresse qui a reçu l'invitation vaut confirmation, de même qu'une adresse que le fournisseur d'identité déclare vérifiée ;
- **un lien à la nouvelle adresse** d'une personne qui [change d'adresse e-mail](/docs/compte/connexion/#changer-dadresse-e-mail). Il est valable 24 heures et ne fonctionne, lui aussi, qu'une fois connecté au compte ;
- **un lien « Mot de passe oublié ? »**, demandé depuis l'écran de connexion. Il est valable une heure et ne sert qu'une fois ;
- **une alerte** quand le mot de passe est changé ou réinitialisé, ou à l'ancienne adresse quand elle est remplacée.

Les messages sont mis en page aux couleurs de l'application, avec une version en texte simple. Ils ne contiennent ni image, ni pistage : rien n'indique s'ils ont été lus.

Les deux derniers ne partent que vers une adresse confirmée. L'écran « Mot de passe oublié » répond la même chose que le compte existe ou non. Un compte reçoit au plus 3 de ces liens par heure.

## Confirmation obligatoire

Dès que l'envoi d'e-mails est configuré, un membre doit confirmer son adresse avant d'utiliser l'application. D'ici là, un seul écran s'affiche après la connexion : il permet de recevoir un autre lien, de corriger l'adresse ou de se déconnecter.

L'administrateur n'est pas bloqué, pour pouvoir corriger un envoi d'e-mails qui ne fonctionne pas. L'accueil et les réglages lui rappellent de confirmer son adresse.

## À faire après la configuration

- S'envoyer un message d'essai depuis la page « Administration » : si l'envoi ne fonctionne pas, les membres dont l'adresse n'est pas confirmée n'ont plus accès à l'application.
- Prévenir les membres déjà inscrits : à leur prochaine visite, ils doivent demander un lien de confirmation. Leurs données sont conservées.
- Confirmer l'adresse de l'administrateur depuis l'accueil. C'est son seul moyen de retrouver son accès s'il oublie son mot de passe.

Les liens envoyés commencent toujours par `SMI_PUBLIC_URL`, quelle que soit l'adresse par laquelle la demande est arrivée.
