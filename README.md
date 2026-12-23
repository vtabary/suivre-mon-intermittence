# Suivre mon intermittence

## Description

Ce projet est une application "self-hosted" (hébergée soi même) pour suivre les cachets et les informations liées à son intermittence. Elle permet de calculer le nombre d'heures faites, prévues, et manquantes pour valider son intermittence à la date anniversaire. Elle permet également de calculer son indemnité en prévision une fois les cachets nécessaires réunis. Elle permet aussi de préparer l'avis d'imposition de l'année fiscale si tous les cachets sont renseignés.

Elle est multi-utilisateur et permet donc de partager l'application avec d'autres intermittents tout en conservant la vie privée.

Une application Android, iOS et desktop permet également d'accéder aux fonctionnalités.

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
| `pnpm build` | compile le serveur, l'interface et les bibliothèques |
| `pnpm --filter @smi/api start` | lance le serveur compilé |
| `pnpm --filter @smi/db generate` | crée une migration après une modification de `libs/db/src/schema.ts` |

### Configuration du serveur

Le serveur se règle par variables d'environnement, toutes facultatives :

| Variable | Défaut | Effet |
|---|---|---|
| `HOST` | `127.0.0.1` | adresse d'écoute ; `0.0.0.0` rend le serveur accessible depuis le réseau |
| `PORT` | `3000` | port d'écoute ; en développement, l'interface s'y adapte |
| `DATA_DIR` | `data` | dossier de la base de données ; un chemin relatif part du dossier de lancement, soit `apps/api/data` avec les commandes ci-dessus |
| `LOG_LEVEL` | `info` | détail des journaux : `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent` |

La base `smi.sqlite` est créée au premier lancement, et les migrations en attente sont appliquées à chaque démarrage.

`GET /api/health` indique l'état du serveur et de la base : code 200 si tout fonctionne, 503 sinon.

### Interface

L'interface s'adapte au téléphone et à l'ordinateur. L'accueil affiche l'état du serveur, et les réglages permettent de choisir un thème clair, sombre ou identique à celui de l'appareil.

En développement, elle transmet au serveur les requêtes vers `/api`. Le serveur compilé ne la distribue pas encore : ce sera le cas avec l'image Docker.

Les composants de `apps/web/src/components/ui` viennent de [shadcn/ui](https://ui.shadcn.com). Pour en ajouter un, lancer `pnpm dlx shadcn@latest add <composant>` depuis `apps/web`, puis `pnpm format`.

Le logo est dans `apps/web/src/components/logo.tsx`, le favicon et l'icône pour téléphone dans `apps/web/public`. `apps/web/assets/app-icon.svg` est la source de `apple-touch-icon.png` (180 × 180 px), à régénérer si elle change.

### Organisation

| Dossier | Contenu |
|---|---|
| `apps/api` | serveur Fastify |
| `apps/web` | interface React |
| `libs/db` | schéma de la base, migrations et connexion SQLite |
| `libs/rules` | calculs réglementaires, sans aucune dépendance |
| `libs/schemas` | schémas de validation partagés entre le serveur et l'interface |

Chaque projet déclare une étiquette `scope:…` dans son `package.json`. ESLint s'en sert pour refuser les dépendances non prévues entre projets (voir `eslint.config.js`).

## IA disclosure

This application (bug fixes, new features, tests and documentation) has been written with the assistance of [Claude Code](https://claude.com/claude-code), an AI coding assistant by Anthropic. The maintainer directed this work, made the design decisions and validated the changes before committing them.
