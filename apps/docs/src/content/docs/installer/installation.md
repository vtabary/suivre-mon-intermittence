---
title: Installation
description: Installer l’application avec Docker, la mettre à jour et protéger ses données.
---

L'application s'installe avec [Docker](https://docs.docker.com/engine/install/) et son module Compose.

:::caution[Application en cours de développement]
Des fonctions manquent, d'autres peuvent changer, et des erreurs sont possibles.
:::

## Lancer l'application

1. Télécharger une copie du dépôt, puis entrer dans son dossier :

   ```sh
   git clone https://github.com/vtabary/suivre-mon-intermittence.git
   cd suivre-mon-intermittence
   ```

2. Construire et lancer l'application :

   ```sh
   docker compose up --build --detach
   ```

3. Ouvrir <http://127.0.0.1:3000> et créer le premier compte, qui sera l'administrateur.

:::danger[Créer ce compte tout de suite]
Le faire avant de rendre l'application accessible à d'autres : tant que ce compte n'existe pas, la première personne qui ouvre la page peut le créer.
:::

L'application n'est d'abord accessible que depuis la machine où elle est installée. Pour l'ouvrir depuis d'autres appareils, voir les [réglages](/suivre-mon-intermittence/docs/installer/reglages/) et l'[accès en HTTPS](/suivre-mon-intermittence/docs/installer/proxy-https/).

Par défaut, les données sont dans un fichier SQLite. Pour utiliser PostgreSQL, [choisir la base](/suivre-mon-intermittence/docs/installer/base-de-donnees/) avant de créer le premier compte.

## Mettre à jour

L'application change encore souvent. Avant chaque mise à jour, lire le [journal des changements](https://github.com/vtabary/suivre-mon-intermittence/blob/main/CHANGELOG.md) et [sauvegarder les données](/suivre-mon-intermittence/docs/installer/sauvegarde/).

Récupérer ensuite la nouvelle version du dépôt et relancer la même commande :

```sh
git pull
docker compose up --build --detach
```

## Où sont les données

La base de données SQLite est dans le volume Docker `suivre-mon-intermittence_data`, avec le fichier `auth-secret`, créé au premier lancement : cette clé signe les cookies de connexion et chiffre les secrets de la double authentification. Ne pas la communiquer, et **la [sauvegarder](/suivre-mon-intermittence/docs/installer/sauvegarde/) avec la base**. Si elle est perdue, une autre est créée : tout le monde doit se reconnecter, et les codes de double authentification, y compris ceux de secours, ne fonctionnent plus. L'administrateur peut alors la réinitialiser pour les autres comptes, mais pas pour le sien, qui ne s'ouvrirait plus qu'avec une passkey ou le fournisseur d'identité.

Le volume est conservé quand le conteneur est arrêté, supprimé ou mis à jour. **`docker compose down --volumes` l'efface définitivement.**
