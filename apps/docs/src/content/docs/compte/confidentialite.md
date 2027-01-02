---
title: Confidentialité
description: Qui peut voir les données saisies.
---

Les données restent sur le serveur choisi par la personne qui a installé l'application, et dans ses sauvegardes. Il n'y a pas de publicité, pas de mesure d'audience par défaut, et rien n'est transmis à France Travail.

## Qui peut voir quoi

| Personne | Ce qu'elle peut voir |
|---|---|
| Les autres personnes inscrites | rien |
| L'administrateur, dans l'application | l'adresse e-mail des comptes, mais pas les contrats ni les autres saisies |
| La personne qui gère le serveur | techniquement, **tout** |

**Les données ne sont pas chiffrées dans la base.** Avoir accès au serveur ou à ses sauvegardes suffit pour les lire. Ne créer un compte que sur le serveur d'une personne de confiance, ou installer le sien.

L'administrateur peut aussi [réinitialiser l'accès à un compte](/docs/administrer/comptes/) et s'en servir pour y entrer. La personne concernée le remarquerait, car son mot de passe ne fonctionnerait plus.

## Limites à connaître

- **Sans HTTPS**, les mots de passe et les données circulent en clair sur le réseau. Voir [Derrière un proxy HTTPS](/docs/installer/proxy-https/).
- **Les journaux du serveur** contiennent l'adresse IP, la date et la page demandée. L'application ne fixe pas leur durée de conservation.
- **Les sauvegardes** gardent les données supprimées depuis, jusqu'à leur propre effacement.
- **Le service d'envoi d'e-mails**, s'il est configuré, voit les adresses et les messages, dont les liens de réinitialisation.
- **Le fournisseur d'identité**, s'il est utilisé, sait qui se connecte et quand, mais ne reçoit pas les données saisies.
- **Cloudflare**, si le captcha est activé avec [Turnstile](/docs/administrer/captcha/#utiliser-cloudflare-turnstile), reçoit l'adresse IP et des informations techniques sur le navigateur à l'envoi des formulaires ouverts sans compte. Il ne reçoit ni l'adresse e-mail, ni le mot de passe. Par défaut, le captcha ne contacte aucun service.
- **Matomo**, si l'administrateur a configuré la [mesure d'audience](/docs/administrer/mesure-d-audience/), reçoit le type des pages ouvertes, l'adresse IP et des informations techniques sur le navigateur, mais aucune donnée saisie. Chacun peut le refuser dans la page « Mentions légales et confidentialité ».
- **Les absences** pour maladie, maternité ou accident du travail sont des données de santé. Leur saisie est facultative.
- **Un fichier exporté** n'est plus protégé par l'application.

## Effacer ses données

Chacun peut [supprimer son compte](/docs/compte/connexion/#supprimer-son-compte) et toutes ses données depuis les réglages, sauf l'administrateur.

La page « Mentions légales et confidentialité » de l'application, accessible depuis l'écran de connexion et la page « À propos », détaille les données enregistrées, leur durée de conservation et les droits de chacun. L'administrateur y [indique qui gère le serveur](/docs/administrer/mentions-legales/).
