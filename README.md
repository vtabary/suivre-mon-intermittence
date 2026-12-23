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
| `pnpm serve` | lance l'application en développement (sans effet tant que `apps/` est vide) |
| `pnpm check` | lance toutes les vérifications ci-dessous |
| `pnpm format` | met en forme le code (`pnpm format:check` pour vérifier seulement) |
| `pnpm lint` | analyse le code avec ESLint |
| `pnpm typecheck` | vérifie les types |
| `pnpm test` | lance les tests |
| `pnpm build` | compile les bibliothèques |

### Organisation

| Dossier | Contenu |
|---|---|
| `libs/rules` | calculs réglementaires, sans aucune dépendance |
| `libs/schemas` | schémas de validation partagés entre le serveur et l'interface |

Chaque projet déclare une étiquette `scope:…` dans son `package.json`. ESLint s'en sert pour refuser les dépendances non prévues entre projets (voir `eslint.config.js`).

## IA disclosure

This application (bug fixes, new features, tests and documentation) has been written with the assistance of [Claude Code](https://claude.com/claude-code), an AI coding assistant by Anthropic. The maintainer directed this work, made the design decisions and validated the changes before committing them.
