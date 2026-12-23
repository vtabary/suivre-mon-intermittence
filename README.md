# Suivre mon intermittence

## Description

Ce projet est une application "self-hosted" (hébergée soi même) pour suivre les cachets et les informations liées à son intermittence. Elle permet de calculer le nombre d'heures faites, prévues, et manquantes pour valider son intermittence à la date anniversaire. Elle permet également de calculer son indemnité en prévision une fois les cachets nécessaires réunis. Elle permet aussi de préparer l'avis d'imposition de l'année fiscale si tous les cachets sont renseignés.

Elle est multi-utilisateur et permet donc de partager l'application avec d'autres intermittents tout en conservant la vie privée.

Une application Android, iOS et desktop permet également d'accéder aux fonctionnalités.

## Installation

L'application s'installe avec [Docker](https://docs.docker.com/engine/install/) et son module Compose. Elle est en cours de construction : on peut créer le compte administrateur, inviter d'autres personnes, gérer les comptes et se connecter avec un fournisseur d'identité, mais il n'y a pas encore de saisie.

Depuis une copie du dépôt :

```sh
docker compose up --build --detach
```

Ouvrir ensuite <http://127.0.0.1:3000> et créer le premier compte, qui sera l'administrateur. **Le faire avant de rendre l'application accessible à d'autres :** tant que ce compte n'existe pas, la première personne qui ouvre la page peut le créer.

Pour mettre à jour, récupérer la nouvelle version du dépôt et relancer la même commande.

Les réglages se placent dans un fichier `.env`, à côté de `compose.yml`. Le modèle [sample.env](sample.env) les décrit tous : le copier avec `cp sample.env .env`, puis retirer le `#` devant ceux à changer.

| Variable | Défaut | Effet |
|---|---|---|
| `SMI_HOST` | `127.0.0.1` | adresse d'écoute sur la machine ; `0.0.0.0` rend l'application accessible depuis le réseau, en HTTP non chiffré et sans tenir compte de certains pare-feu comme `ufw` |
| `SMI_PORT` | `3000` | port d'écoute sur la machine |
| `SMI_TRUSTED_PROXIES` | aucun | adresses du proxy placé devant l'application (voir ci-dessous) |
| `SMI_PUBLIC_URL` | aucun | adresse à laquelle on ouvre l'application, par exemple `https://smi.example.org`, sans chemin ; obligatoire avec OIDC |
| `SMI_OIDC_…` | aucun | connexion avec un fournisseur d'identité (voir [plus bas](#se-connecter-avec-un-fournisseur-didentité-oidc)) |
| `LOG_LEVEL` | `info` | détail des journaux, visibles avec `docker compose logs` |

La base de données est dans le volume Docker `suivre-mon-intermittence_data`, avec le fichier `auth-secret`, créé au premier lancement : cette clé signe les cookies de connexion. Ne pas la communiquer. Si elle est perdue, une autre est créée et tout le monde doit se reconnecter.

Le volume est conservé quand le conteneur est arrêté, supprimé ou mis à jour. **`docker compose down --volumes` l'efface définitivement.**

### Derrière un proxy HTTPS

Indiquer dans `SMI_TRUSTED_PROXIES` l'adresse du proxy telle que le conteneur la voit : IP ou plage CIDR, séparées par des virgules, par exemple `172.18.0.1`. Le proxy doit transmettre `X-Forwarded-For` et `X-Forwarded-Proto`.

Sans ce réglage, le cookie de connexion n'est pas réservé au HTTPS, et les tentatives de connexion et d'inscription de tous les visiteurs sont comptées ensemble. Ne pas y mettre d'adresses autres que celles du proxy : elles pourraient contourner cette limite.

### Inviter d'autres personnes

La page « Administration », visible du seul administrateur, crée des liens d'invitation. L'application n'envoie pas d'e-mail : le lien est à transmettre soi-même.

- Un lien permet de créer un seul compte, dans les 7 jours. Il peut être révoqué avant d'avoir servi.
- Il n'est affiché qu'à sa création, car seule son empreinte est enregistrée. S'il est perdu, le révoquer et en créer un autre.
- Toute personne qui a le lien peut s'en servir : le transmettre par un moyen privé.
- Il reprend l'adresse ouverte dans le navigateur de l'administrateur. Le créer depuis une adresse que l'invité peut joindre, et non depuis `127.0.0.1`.

### Ouvrir les inscriptions

Dans la page « Administration », l'interrupteur « Inscriptions libres » permet à toute personne qui peut ouvrir l'application de créer un compte, sans invitation. Il est désactivé par défaut. Le désactiver ne change rien aux comptes existants ni aux invitations en attente.

Quand il est activé, une même adresse peut faire 10 tentatives d'inscription par période de 15 minutes.

### Gérer les comptes

La page « Administration » liste les comptes et permet de :

- **désactiver un compte** : il est aussitôt déconnecté de tous ses appareils et ne peut plus se connecter. Ses données sont conservées, et il peut être réactivé ;
- **réinitialiser un mot de passe** : l'application crée un lien à transmettre soi-même, par un moyen privé. Il ne sert qu'une fois, dans les 24 heures, et n'est affiché qu'à sa création. En créer un autre annule le précédent. L'ancien mot de passe reste valable tant que le lien n'a pas servi ; ensuite, les autres appareils du compte sont déconnectés.

Ces actions sont impossibles sur le compte administrateur. L'administrateur ne voit pas les données des autres comptes dans l'application, mais il pourrait utiliser lui-même un lien de réinitialisation pour entrer dans un compte : la personne le remarquerait, car son mot de passe ne fonctionnerait plus.

### Se connecter avec un fournisseur d'identité (OIDC)

En plus des mots de passe, l'application accepte un fournisseur compatible OpenID Connect : Authentik, Authelia, Keycloak, Dex…

1. Chez le fournisseur, créer un client « confidentiel » (avec un secret), de type « Authorization Code », avec les portées `openid` et `email`. Lui déclarer l'adresse de retour `https://smi.example.org/api/oidc/callback`, en remplaçant le début par celle de l'application.
2. Dans le fichier `.env`, renseigner `SMI_PUBLIC_URL` et ces variables, puis relancer `docker compose up --detach` :

| Variable | Effet |
|---|---|
| `SMI_OIDC_ISSUER` | adresse du fournisseur (« issuer »), sans `/.well-known/openid-configuration` |
| `SMI_OIDC_CLIENT_ID` | identifiant du client |
| `SMI_OIDC_CLIENT_SECRET` | secret du client |
| `SMI_OIDC_LABEL` | facultatif : nom affiché sur le bouton « Continuer avec … » (`OpenID` par défaut) |

3. Dans la page « Administration », vérifier que le fournisseur est « Joignable ». Le secret n'y est jamais affiché.

Le fournisseur doit être joignable à la même adresse depuis le navigateur et depuis le conteneur. Il doit signer ses jetons avec une clé asymétrique (RS256 par exemple) : dans Authentik, choisir une « clé de signature ». Le client s'authentifie par la méthode `client_secret_basic`.

**Qui peut se connecter :**

- Un compte existant se lie depuis les réglages, une fois connecté, puis se délie de la même façon. Une adresse e-mail identique ne suffit jamais à donner accès à un compte.
- Un lien d'invitation permet aussi de créer son compte avec le fournisseur.
- L'interrupteur « Inscription avec … » de la page « Administration » crée un compte à la première connexion de toute personne que le fournisseur accepte. Il est désactivé par défaut, et indépendant des inscriptions libres.
- Le premier compte, administrateur, est toujours créé avec un mot de passe.

**À savoir :**

- « Masquer la connexion par mot de passe » simplifie l'écran de connexion, mais n'interdit rien : un lien « Utiliser un mot de passe » reste affiché, pour se connecter si le fournisseur est en panne.
- Un compte sans mot de passe ne peut pas être délié. Pour en obtenir un, demander un lien de réinitialisation à l'administrateur.
- Un compte lié est reconnu par l'adresse du fournisseur et l'identifiant qu'il attribue. Changer `SMI_OIDC_ISSUER` rompt donc tous les liens.
- Désactiver quelqu'un chez le fournisseur ne ferme pas ses sessions dans l'application : désactiver aussi son compte dans la page « Administration ». De même, se déconnecter de l'application ne déconnecte pas du fournisseur.
- Les jetons du fournisseur ne sont pas conservés.

### Comptes et connexion

- Un compte est identifié par une adresse e-mail, qui sert uniquement à se connecter : aucun e-mail n'est envoyé.
- Le mot de passe compte au moins 12 caractères. Seule son empreinte (Argon2id) est enregistrée.
- Une copie de la base de données seule ne permet pas de se connecter à la place de quelqu'un ; avec le fichier `auth-secret`, si. Protéger les deux.
- Un appareil reste connecté tant qu'il est utilisé au moins une fois tous les 30 jours.
- Après 5 échecs sur un compte, ou 30 au total, les connexions venant de la même adresse sont bloquées pendant 15 minutes au plus. Redémarrer l'application lève le blocage.
- Les réglages permettent de changer le mot de passe, ce qui déconnecte les autres appareils, et de déconnecter les appareils un par un ou tous à la fois.

En cas de mot de passe oublié, demander un lien de réinitialisation à l'administrateur. Il n'existe pas encore de moyen de récupérer le mot de passe de l'administrateur lui-même.

## Développement

L'application est basée sur la stack de développement React et shadcn pour l'interface et node et fastify pour le serveur. La base de données est une base sqlite. Nx est utilisé pour gérer le projet

L'avancement est suivi dans [docs/plan.md](docs/plan.md).

### Prérequis

- Node.js 26 ou plus récent
- pnpm 12 : `npm install -g pnpm@12.30.1`

### Commandes

| Commande | Effet |
|---|---|
| `pnpm install` | installe les dépendances |
| `pnpm serve` | lance le serveur et l'interface en développement ; ouvrir <http://127.0.0.1:5173>, mis à jour à chaque modification |
| `pnpm check` | lance toutes les vérifications ci-dessous |
| `pnpm format` | met en forme le code (`pnpm format:check` pour vérifier seulement) |
| `pnpm lint` | analyse le code avec ESLint |
| `pnpm typecheck` | vérifie les types |
| `pnpm test` | lance les tests |
| `pnpm e2e` | lance les tests de bout en bout (voir plus bas) |
| `pnpm build` | compile le serveur, l'interface et les bibliothèques |
| `pnpm --filter @smi/api start` | lance le serveur compilé |
| `pnpm --filter @smi/db generate` | crée une migration après une modification de `libs/db/src/schema.ts` |

### Configuration du serveur

Hors Docker, le serveur se règle par variables d'environnement, toutes facultatives. L'image Docker fixe elle-même `HOST`, `PORT`, `DATA_DIR` et `WEB_DIR`.

| Variable | Défaut | Effet |
|---|---|---|
| `HOST` | `127.0.0.1` | adresse d'écoute ; `0.0.0.0` rend le serveur accessible depuis le réseau |
| `PORT` | `3000` | port d'écoute ; en développement, l'interface s'y adapte |
| `DATA_DIR` | `data` | dossier de la base de données ; un chemin relatif part du dossier de lancement, soit `apps/api/data` avec les commandes ci-dessus |
| `WEB_DIR` | aucun | dossier de l'interface compilée à distribuer ; sans lui, le serveur ne fournit que l'API |
| `TRUSTED_PROXIES` | aucun | adresses IP ou plages CIDR des proxys dont les en-têtes `X-Forwarded-*` sont pris en compte, séparées par des virgules |
| `PUBLIC_URL` | aucun | adresse de l'application dans le navigateur, sans chemin ; obligatoire avec OIDC, `http://127.0.0.1:5173` en développement |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | aucun | fournisseur d'identité ; à renseigner tous les trois |
| `OIDC_LABEL` | `OpenID` | nom du fournisseur affiché sur les boutons |
| `LOG_LEVEL` | `info` | détail des journaux : `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent` |

La base `smi.sqlite` et la clé `auth-secret` sont créées dans `DATA_DIR` au premier lancement, et les migrations en attente sont appliquées à chaque démarrage.

`GET /api/health` indique l'état du serveur et de la base : code 200 si tout fonctionne, 503 sinon.

Les mots de passe, les sessions et la désactivation des comptes reposent sur [Better Auth](https://www.better-auth.com), configurée dans `apps/api/src/auth/auth.ts`. Ses propres routes ne sont pas exposées : celles de l'application l'appellent, et y ajoutent les invitations, les inscriptions libres et la limite de tentatives.

La connexion OIDC (`apps/api/src/auth/oidc.ts`) utilise une seconde instance de Better Auth, créée à la première utilisation : un fournisseur en panne n'empêche ni le démarrage, ni la connexion par mot de passe. Seul le retour du fournisseur, `GET /api/oidc/callback`, est transmis à une route de la bibliothèque.

Toute route sous `/api` exige une session, sauf si elle est déclarée avec `config: { public: true }`. Celles sous `/api/admin` sont réservées à l'administrateur. Les requêtes de modification venant d'un autre site sont refusées.

### Interface

L'interface s'adapte au téléphone et à l'ordinateur. L'accueil affiche l'état du serveur, et les réglages permettent de choisir un thème clair, sombre ou identique à celui de l'appareil.

En développement, elle transmet au serveur les requêtes vers `/api`. Dans l'image Docker, c'est le serveur qui distribue l'interface compilée.

Les composants de `apps/web/src/components/ui` viennent de [shadcn/ui](https://ui.shadcn.com). Pour en ajouter un, lancer `pnpm dlx shadcn@latest add <composant>` depuis `apps/web`, puis `pnpm format`.

Le logo est dans `apps/web/src/components/logo.tsx`, le favicon et l'icône pour téléphone dans `apps/web/public`. `apps/web/assets/app-icon.svg` est la source de `apple-touch-icon.png` (180 × 180 px), à régénérer si elle change.

### Tests de bout en bout

`pnpm e2e` construit l'image Docker, la lance sur un volume vide, crée le compte administrateur et parcourt l'application avec [Playwright](https://playwright.dev), en tailles ordinateur et téléphone. Il vérifie aussi que les données survivent au remplacement du conteneur, et la connexion OIDC avec un fournisseur [Dex](https://dexidp.io), ajouté par `apps/e2e/compose.yml`. Tout est supprimé à la fin, sans toucher à une instance déjà installée sur la machine.

Il faut Docker et, la première fois, le navigateur de test : `pnpm --filter @smi/e2e exec playwright install --only-shell chromium`. Les ports `3100` et `3101` sont utilisés, ou ceux des variables `E2E_PORT` et `E2E_OIDC_PORT`.

Sur GitHub, `.github/workflows/ci.yml` lance `pnpm check` et `pnpm e2e` à chaque modification de `main` et à chaque pull request.

### Organisation

| Dossier | Contenu |
|---|---|
| `apps/api` | serveur Fastify |
| `apps/web` | interface React |
| `apps/e2e` | tests de bout en bout |
| `libs/db` | schéma de la base, migrations et connexion SQLite |
| `libs/rules` | calculs réglementaires, sans aucune dépendance |
| `libs/schemas` | schémas de validation partagés entre le serveur et l'interface |

Chaque projet déclare une étiquette `scope:…` dans son `package.json`. ESLint s'en sert pour refuser les dépendances non prévues entre projets (voir `eslint.config.js`).

## IA disclosure

This application (bug fixes, new features, tests and documentation) has been written with the assistance of [Claude Code](https://claude.com/claude-code), an AI coding assistant by Anthropic. The maintainer directed this work, made the design decisions and validated the changes before committing them.
