---
title: Sauvegarde et restauration
description: Sauvegarder les données de l’application et les restaurer, sur la même machine ou sur une autre.
---

L'application ne fait pas de sauvegarde elle-même. Les commandes de cette page se lancent dans le dossier de `compose.yml`, sur Linux ou macOS. Elles arrêtent l'application quelques instants, pour que la copie soit cohérente.

## Ce qu'il faut sauvegarder

| Élément | Avec SQLite | Avec PostgreSQL |
|---|---|---|
| Volume `suivre-mon-intermittence_data` | la base et la clé `auth-secret` | la clé `auth-secret` |
| Base PostgreSQL | – | tout le reste |
| Fichier `.env`, s'il existe | les réglages | les réglages, dont le mot de passe de la base |

La base et la clé vont ensemble : sans la clé, tout le monde doit se reconnecter et la double authentification ne fonctionne plus.

:::danger[Ces fichiers donnent accès aux comptes]
Une sauvegarde contient les données de toutes les personnes inscrites, en clair, et la clé qui signe les connexions. La garder dans un endroit privé, de préférence chiffré, et sur une autre machine que le serveur. Elle garde aussi les données des comptes supprimés depuis, que la restaurer ferait revenir : effacer les sauvegardes trop anciennes.
:::

## Sauvegarder

### Avec SQLite

```sh
umask 077
docker compose stop app
docker compose run --rm --no-deps -T app tar -czf - -C /data . > "donnees-$(date +%F-%H%M).tar.gz"
docker compose up --detach
```

`umask 077` réserve les fichiers créés à votre utilisateur.

### Avec PostgreSQL

Si PostgreSQL a été [installé avec l'application](/suivre-mon-intermittence/docs/installer/base-de-donnees/) :

```sh
umask 077
docker compose stop app
docker compose exec -T database pg_dump --username=smi --format=custom smi > "base-$(date +%F-%H%M).dump"
docker compose run --rm --no-deps -T app tar -czf - -C /data . > "donnees-$(date +%F-%H%M).tar.gz"
docker compose up --detach
```

Avec un serveur PostgreSQL existant, sauvegarder sa base avec les outils de ce serveur, et le volume avec les commandes prévues pour SQLite.

### Vérifier la sauvegarde

Afficher le contenu du fichier, en remplaçant son nom :

```sh
tar -tzf donnees-2026-12-28-2130.tar.gz
```

La liste doit contenir `./auth-secret` et, avec SQLite, `./smi.sqlite`. Une erreur ou une liste vide signale une sauvegarde inutilisable.

Copier ensuite les fichiers, avec `.env`, sur une autre machine. Le plus sûr est d'essayer de temps en temps une restauration sur une machine de test.

## Restaurer

:::caution[Les données actuelles sont effacées]
La restauration remplace tout ce que contient l'application. Si elle fonctionne encore, la sauvegarder d'abord. Vérifier aussi le fichier à restaurer, comme ci-dessus.
:::

### Préparer une nouvelle machine

Sur la machine d'origine, passer directement à la suite. Sur une autre :

1. Installer Docker et télécharger `compose.yml`, ainsi que `compose.postgresql.yml` s'il était utilisé, comme pour une [installation](/suivre-mon-intermittence/docs/installer/installation/), sans lancer l'application.
2. Placer le fichier `.env` sauvegardé à côté de `compose.yml`.
3. Télécharger l'application :

   ```sh
   docker compose pull
   ```

La version de l'application doit être la même que lors de la sauvegarde, ou plus récente : la base est alors mise à jour au démarrage. Une version plus ancienne peut ne pas savoir la lire.

### Restaurer avec SQLite

Remplacer le nom du fichier par celui de la sauvegarde :

```sh
docker compose stop app
docker compose run --rm --no-deps -T app sh -c 'find /data -mindepth 1 -delete && tar -xzf - -C /data' < donnees-2026-12-28-2130.tar.gz
docker compose up --detach
```

### Restaurer avec PostgreSQL

Remplacer les noms des deux fichiers par ceux de la même sauvegarde :

```sh
docker compose stop app
docker compose up --detach --wait database
docker compose exec -T database dropdb --username=smi --if-exists --force smi
docker compose exec -T database createdb --username=smi smi
docker compose exec -T database pg_restore --username=smi --dbname=smi --exit-on-error < base-2026-12-28-2130.dump
docker compose run --rm --no-deps -T app sh -c 'find /data -mindepth 1 -delete && tar -xzf - -C /data' < donnees-2026-12-28-2130.tar.gz
docker compose up --detach
```

### Vérifier la restauration

Ouvrir l'application et se connecter : les contrats doivent être ceux du jour de la sauvegarde. Si elle ne répond pas, `docker compose logs app` en donne la raison.

Les passkeys et les liens déjà envoyés ne fonctionnent que si l'application garde la même adresse, celle de `SMI_PUBLIC_URL`.
