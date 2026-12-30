---
title: Installation
description: Installer l’application avec Docker, la mettre à jour et protéger ses données.
---

L'application s'installe avec [Docker](https://docs.docker.com/engine/install/) et son module Compose.

:::caution[Application en cours de développement]
Des fonctions manquent, d'autres peuvent changer, et des erreurs sont possibles.
:::

## Lancer l'application

1. Créer un dossier et y télécharger le fichier `compose.yml` :

   ```sh
   mkdir suivre-mon-intermittence
   cd suivre-mon-intermittence
   curl -fLO https://raw.githubusercontent.com/vtabary/suivre-mon-intermittence/main/compose.yml
   ```

2. Télécharger et lancer l'application :

   ```sh
   docker compose up --detach
   ```

3. Ouvrir <http://127.0.0.1:3000> et créer le premier compte, qui sera l'administrateur.

:::danger[Créer ce compte tout de suite]
Le faire avant de rendre l'application accessible à d'autres : tant que ce compte n'existe pas, la première personne qui ouvre la page peut le créer.
:::

L'image Docker fonctionne sur les machines `amd64` (la plupart des ordinateurs et des serveurs) et `arm64` (Raspberry Pi avec un système 64 bits, par exemple).

L'application n'est d'abord accessible que depuis la machine où elle est installée. Pour l'ouvrir depuis d'autres appareils, voir les [réglages](/docs/installer/reglages/) et l'[accès en HTTPS](/docs/installer/proxy-https/).

Par défaut, les données sont dans un fichier SQLite. Pour utiliser PostgreSQL, [choisir la base](/docs/installer/base-de-donnees/) avant de créer le premier compte.

## Mettre à jour

L'application change encore souvent. Avant chaque mise à jour, lire le [journal des changements](https://github.com/vtabary/suivre-mon-intermittence/blob/main/CHANGELOG.md) et [sauvegarder les données](/docs/installer/sauvegarde/).

Lancer ensuite, dans le dossier de `compose.yml` :

```sh
curl -fLO https://raw.githubusercontent.com/vtabary/suivre-mon-intermittence/main/compose.yml
docker compose pull
docker compose up --detach
```

La première commande remplace `compose.yml` : ne pas le modifier, et placer ses [réglages](/docs/installer/reglages/) dans `.env`. Avec PostgreSQL installé par l'application, télécharger aussi `compose.postgresql.yml` de la même façon.

La dernière version est installée, sauf si `SMI_VERSION` en indique une autre dans `.env`. La base de données est mise à jour au démarrage.

Vérifier ensuite que le conteneur est « healthy » :

```sh
docker compose ps
```

Si l'application ne démarre pas, `docker compose logs app` en donne la raison.

**Ne pas revenir à une version plus ancienne :** elle peut ne pas savoir lire les données. Le seul moyen est de [restaurer la sauvegarde](/docs/installer/sauvegarde/#restaurer) faite avant la mise à jour, avec le numéro de l'ancienne version dans `SMI_VERSION`. Ce qui a été saisi depuis est alors perdu.

### Depuis une copie du dépôt

Si l'application a été installée avec `git clone`, `git pull` remplace la commande `curl`. Les données sont conservées.

## Construire l'image soi-même

Pour essayer une modification ou une version pas encore publiée, depuis une copie du dépôt :

```sh
docker compose --file compose.yml --file compose.build.yml up --build --detach
```

## Où sont les données

La base de données SQLite est dans le volume Docker `suivre-mon-intermittence_data`, avec le fichier `auth-secret`, créé au premier lancement : cette clé signe les cookies de connexion et chiffre les secrets de la double authentification. Ne pas la communiquer, et **la [sauvegarder](/docs/installer/sauvegarde/) avec la base**. Si elle est perdue, une autre est créée : tout le monde doit se reconnecter, et les codes de double authentification, y compris ceux de secours, ne fonctionnent plus. L'administrateur peut alors la réinitialiser pour les autres comptes, mais pas pour le sien, qui ne s'ouvrirait plus qu'avec une passkey ou le fournisseur d'identité.

Le volume est conservé quand le conteneur est arrêté, supprimé ou mis à jour. **`docker compose down --volumes` l'efface définitivement.**
