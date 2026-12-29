---
title: Base de données
description: Garder SQLite ou utiliser PostgreSQL.
---

Par défaut, les données sont dans un fichier SQLite : il n'y a rien à installer ni à régler, et cela suffit largement pour quelques dizaines de personnes. PostgreSQL est proposé à ceux qui préfèrent ce serveur, ou qui en ont déjà un avec ses sauvegardes.

**Choisir avant de créer le premier compte :** les données ne sont pas transférées d'une base à l'autre. Changer ce réglage ouvre une application vide, sans effacer l'ancienne base.

Dans le fichier `.env`, choisir l'une de ces possibilités, puis relancer `docker compose up --detach` :

- **Installer PostgreSQL avec l'application**, après avoir téléchargé `compose.postgresql.yml` à côté de `compose.yml` :

  ```sh
  curl -fLO https://raw.githubusercontent.com/vtabary/suivre-mon-intermittence/main/compose.postgresql.yml
  ```

  Puis, dans `.env` :

  ```sh
  COMPOSE_FILE=compose.yml:compose.postgresql.yml
  SMI_POSTGRES_PASSWORD='un mot de passe'
  ```

  Les données sont dans le volume `suivre-mon-intermittence_database`. Le mot de passe est fixé à la création de la base : le changer ensuite dans `.env` empêche l'application de s'y connecter.

- **Utiliser un serveur PostgreSQL existant :**

  ```sh
  SMI_DATABASE_URL='postgresql://smi:mot-de-passe@postgresql.example.org:5432/smi'
  ```

  La base doit exister et appartenir à cet utilisateur ; l'application y crée ses tables. Dans le mot de passe, les caractères comme `@`, `/` ou `#` doivent être encodés (`%40`, `%2F`, `%23`). Pour chiffrer la connexion, ajouter `?sslmode=verify-full` à la fin de l'adresse. Depuis le conteneur, `localhost` désigne le conteneur lui-même, pas la machine.

Avec PostgreSQL, le volume `suivre-mon-intermittence_data` reste nécessaire : il contient la clé `auth-secret`, à [sauvegarder](/suivre-mon-intermittence/docs/installer/sauvegarde/) avec la base. L'application est testée avec PostgreSQL 18.
