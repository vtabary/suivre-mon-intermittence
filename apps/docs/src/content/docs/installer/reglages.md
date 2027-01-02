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
| `SMI_TRUSTED_PROXIES` | aucun | adresses du proxy placé devant l'application (voir [Derrière un proxy HTTPS](/docs/installer/proxy-https/)) |
| `SMI_HSTS` | `true` | oblige les navigateurs venus en HTTPS à y rester ; `false` pour désactiver (voir [Derrière un proxy HTTPS](/docs/installer/proxy-https/#rester-en-https)) |
| `SMI_PUBLIC_URL` | aucun | adresse à laquelle on ouvre l'application, par exemple `https://smi.example.org`, sans chemin ; obligatoire avec OIDC, SMTP et les [passkeys](/docs/compte/double-authentification/) |
| `SMI_DATABASE_URL`, `SMI_POSTGRES_PASSWORD` | aucun | utilisation de PostgreSQL à la place de SQLite (voir [Base de données](/docs/installer/base-de-donnees/)) |
| `SMI_OIDC_…` | aucun | connexion avec un fournisseur d'identité (voir [Fournisseur d'identité](/docs/installer/fournisseur-identite/)) |
| `SMI_SMTP_…` | aucun | envoi d'e-mails (voir [E-mails](/docs/installer/e-mails/)) |
| `SMI_TURNSTILE_…` | aucun | captcha vérifié par Cloudflare Turnstile (voir [Se protéger des robots](/docs/administrer/captcha/#utiliser-cloudflare-turnstile)) |
| `SMI_MATOMO_URL`, `SMI_MATOMO_SITE_ID` | aucun | comptage des pages ouvertes avec Matomo (voir [Mesurer l'audience](/docs/administrer/mesure-d-audience/)) |
| `LOG_LEVEL` | `info` | détail des journaux, visibles avec `docker compose logs` |
