---
title: Réglages
description: Les variables du fichier .env, avec leur valeur par défaut.
---

Tous les réglages sont facultatifs. Ils se placent dans un fichier `.env`, à côté de `compose.yml`.

1. Copier le modèle [sample.env](https://github.com/vtabary/suivre-mon-intermittence/blob/main/sample.env), qui les décrit tous  :

   ```sh
   curl -fL --no-clobber -o .env https://raw.githubusercontent.com/vtabary/suivre-mon-intermittence/main/sample.env
   ```

2. Retirer le `#` devant ceux à changer.
3. Relancer `docker compose up --detach`.

| Variable | Défaut | Effet |
|---|---|---|
| `SMI_VERSION` | `latest` | version à installer, par exemple `0.1.0`, ou `0.1` pour ne recevoir que ses corrections ; ne pas revenir à une version plus ancienne |
| `SMI_HOST` | `127.0.0.1` | adresse d'écoute sur la machine ; `0.0.0.0` rend l'application accessible depuis le réseau, en HTTP non chiffré et sans tenir compte de certains pare-feu comme `ufw` |
| `SMI_PORT` | `3000` | port d'écoute sur la machine |
| `SMI_TRUSTED_PROXIES` | aucun | adresses du proxy placé devant l'application (voir [Derrière un proxy HTTPS](/suivre-mon-intermittence/docs/installer/proxy-https/)) |
| `SMI_PUBLIC_URL` | aucun | adresse à laquelle on ouvre l'application, par exemple `https://smi.example.org`, sans chemin ; obligatoire avec OIDC, SMTP et les [passkeys](/suivre-mon-intermittence/docs/compte/double-authentification/) |
| `SMI_DATABASE_URL`, `SMI_POSTGRES_PASSWORD` | aucun | utilisation de PostgreSQL à la place de SQLite (voir [Base de données](/suivre-mon-intermittence/docs/installer/base-de-donnees/)) |
| `SMI_OIDC_…` | aucun | connexion avec un fournisseur d'identité (voir [Fournisseur d'identité](/suivre-mon-intermittence/docs/installer/fournisseur-identite/)) |
| `SMI_SMTP_…` | aucun | envoi d'e-mails (voir [E-mails](/suivre-mon-intermittence/docs/installer/e-mails/)) |
| `LOG_LEVEL` | `info` | détail des journaux, visibles avec `docker compose logs` |
