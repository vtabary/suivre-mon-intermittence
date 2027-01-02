---
title: Mesurer l'audience
description: Compter les pages ouvertes avec Matomo, sans cookie.
---

Par défaut, l'application ne mesure rien et ne contacte aucun autre site. Pour une instance publique, elle peut envoyer les pages ouvertes à [Matomo](https://fr.matomo.org/), un logiciel libre de mesure d'audience, à installer soi-même ou hébergé par son éditeur.

## Configurer Matomo

1. Dans Matomo, ajouter un site web avec l'adresse de l'application, et noter son numéro (« ID du site »). Le code de suivi proposé n'est pas à copier.
2. Ajouter ces deux réglages au fichier `.env` :

   ```sh
   SMI_MATOMO_URL=https://matomo.example.org
   SMI_MATOMO_SITE_ID=1
   ```

   L'adresse est celle de l'accueil de Matomo, avec son dossier s'il en a un, sans `matomo.php`.

3. Relancer `docker compose up --detach`, puis ouvrir quelques pages : elles apparaissent dans les visites en temps réel de Matomo.

Si l'application est en HTTPS, Matomo doit l'être aussi, sinon le navigateur bloque l'envoi. Un bloqueur de publicité peut aussi l'empêcher : l'application fonctionne de la même façon, mais la visite n'est pas comptée.

## Ce que Matomo reçoit

- le type de page, par exemple `/contrats/:id` : ni le numéro du contrat, ni les filtres, ni le secret d'un lien d'invitation ;
- l'heure, l'adresse IP et les informations que le navigateur donne à tout site, comme son nom et sa version.

Il ne reçoit ni l'adresse e-mail, ni l'identifiant du compte, ni aucune donnée saisie. L'application n'utilise pas le script de Matomo : aucun code extérieur ne s'exécute dans ses pages, et aucun cookie n'est créé.

## Le choix des visiteurs

La page « Mentions légales et confidentialité » décrit la mesure d'elle-même et propose l'interrupteur « Compter mes visites ». Ce choix vaut pour un navigateur, sur un appareil. Rien n'est envoyé non plus quand le navigateur demande de ne pas être suivi (« Do Not Track » ou « Global Privacy Control »).

:::caution[À régler dans Matomo]
Dans l'administration de Matomo, partie « Vie privée », masquer au moins deux octets des adresses IP et supprimer régulièrement les anciennes données. L'application ne peut ni le faire, ni le vérifier.
:::

En France, une mesure d'audience peut se passer du consentement des visiteurs, mais sous des conditions [fixées par la CNIL](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies-solutions-pour-les-outils-de-mesure-daudience). Elles dépendent aussi du réglage de Matomo : c'est à la personne qui gère le serveur de les vérifier.
