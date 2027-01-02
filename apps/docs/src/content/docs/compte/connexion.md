---
title: Compte et connexion
description: Adresse e-mail, mot de passe, appareils connectés et mot de passe oublié.
---

- Un compte est identifié par une adresse e-mail. Elle sert à se connecter et, si l'[envoi d'e-mails](/docs/installer/e-mails/) est configuré, à recevoir les messages décrits dans cette page.
- Le mot de passe compte au moins 12 caractères. Seule son empreinte (Argon2id) est enregistrée.
- Une copie de la base de données seule ne permet pas de se connecter à la place de quelqu'un ; avec le fichier `auth-secret`, si, même avec la double authentification. Protéger les deux.
- Un appareil reste connecté tant qu'il est utilisé au moins une fois tous les 30 jours.
- Une même adresse IP peut faire 3 tentatives de connexion de suite, puis doit attendre 10 secondes. Les autres demandes sensibles (inscription, codes, liens envoyés par e-mail) ont une limite semblable, de 60 secondes au plus. Une personne qui dispose de beaucoup d'adresses n'est pas arrêtée par cette limite : la longueur du mot de passe reste la vraie protection.
- Les réglages permettent de changer le mot de passe, ce qui déconnecte les autres appareils, et de déconnecter les appareils un par un ou tous à la fois. Au-delà de 24 heures après la connexion, il faut se reconnecter pour voir la liste des appareils ou délier son compte du fournisseur d'identité.

## Confirmer son adresse e-mail

Si l'envoi d'e-mails est configuré, l'application ne s'ouvre qu'une fois l'adresse confirmée, avec le lien reçu à l'inscription. Il est valable 24 heures et s'ouvre en étant connecté à son compte. L'écran affiché en attendant permet d'en recevoir un autre ou de corriger l'adresse. Une adresse qui a reçu l'invitation, ou que le fournisseur d'identité déclare vérifiée, est déjà confirmée.

Le compte administrateur reste utilisable sans cette confirmation.

## Changer d'adresse e-mail

Dans les réglages, « Modifier l'adresse e-mail » demande la nouvelle adresse et le mot de passe. Un compte qui n'a pas de mot de passe, car il se connecte avec un fournisseur d'identité, doit s'être connecté depuis moins de 24 heures ; son compte chez ce fournisseur ne change pas.

- **Si l'envoi d'e-mails est configuré**, un lien est envoyé à la nouvelle adresse. L'ancienne reste valable tant que ce lien n'a pas été ouvert, dans les 24 heures et en étant connecté au compte. Elle reçoit ensuite une alerte, si elle était confirmée. Un compte peut faire 5 demandes par heure.
- **Sinon**, le changement est immédiat. Bien vérifier l'adresse : c'est elle qui sert à se connecter.

Deux comptes ne peuvent pas avoir la même adresse. Quand l'envoi d'e-mails est configuré, l'application n'indique pas qu'une adresse est déjà prise : aucun lien n'est alors envoyé. Le changement annule les liens de réinitialisation du mot de passe en attente.

Les données, les appareils connectés, la double authentification et les passkeys sont conservés. L'application d'authentification et l'appareil peuvent continuer d'afficher l'ancienne adresse.

## Supprimer son compte

« Supprimer mon compte », en bas des réglages, efface aussitôt et définitivement le compte et toutes ses données : profil, employeurs, contrats, dates, paiements, absences, formations et droits. L'écran de connexion confirme ensuite la suppression. Pour garder une copie de ses dates, les [exporter](/docs/utiliser/export/) d'abord.

- Le mot de passe est demandé. Un compte qui n'en a pas, car il se connecte avec un fournisseur d'identité, doit s'être connecté depuis moins de 24 heures. Son compte chez ce fournisseur n'est pas supprimé.
- Les sauvegardes du serveur, s'il y en a, contiennent encore les données jusqu'à ce que la personne qui l'administre les efface.
- Le compte administrateur ne peut pas être supprimé : plus personne ne pourrait gérer les autres.

## Mot de passe oublié

Utiliser « Mot de passe oublié ? » sur l'écran de connexion si l'envoi d'e-mails est configuré et l'adresse confirmée. Sinon, demander un lien de réinitialisation à l'administrateur. Sans envoi d'e-mails, il n'existe pas de moyen de récupérer le mot de passe de l'administrateur lui-même.
