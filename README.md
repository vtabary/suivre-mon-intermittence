<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
  <img src="docs/images/logo-light.svg" alt="Logo de Suivre mon intermittence" width="120">
</picture>

# Suivre mon intermittence

[![Dernière version](https://img.shields.io/github/v/release/vtabary/suivre-mon-intermittence?label=version)](https://github.com/vtabary/suivre-mon-intermittence/releases/latest)
[![CI](https://github.com/vtabary/suivre-mon-intermittence/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vtabary/suivre-mon-intermittence/actions/workflows/ci.yml?query=branch%3Amain)
[![Couverture des tests](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fvtabary%2Fsuivre-mon-intermittence%2Fmain%2Fcoverage.json&query=%24.statements&suffix=%20%25&label=couverture&color=brightgreen)](#couverture-des-tests)
[![Image Docker](https://img.shields.io/badge/docker-amd64%20%7C%20arm64-2496ED?logo=docker&logoColor=white)](https://github.com/vtabary/suivre-mon-intermittence/pkgs/container/suivre-mon-intermittence)
[![Licence](https://img.shields.io/github/license/vtabary/suivre-mon-intermittence?label=licence)](LICENSE)
[![Documentation](https://img.shields.io/badge/documentation-en%20ligne-blue)](https://suivre-mon-intermittence.fr/docs/)

> [!WARNING]
> **L'application est encore en cours de développement.** Elle est utilisable, mais des fonctions manquent, d'autres peuvent changer, et des erreurs sont possibles. Garder une copie de ses contrats ailleurs.

## Description

Suivre mon intermittence est une application web « self-hosted » (hébergée soi-même) pour les intermittents du spectacle. Elle sert à suivre ses cachets et à savoir combien d'heures il reste à trouver avant sa date anniversaire.

Elle permet de :

- compter ses heures faites, prévues et manquantes sur les 507 exigées, avec le détail du calcul et l'annexe (8 ou 10) du prochain droit ;
- estimer l'allocation journalière de ce droit, brute et nette, et les jours non indemnisés à son début (délai d'attente et franchises) ;
- estimer ce que verse chaque mois du droit en cours, selon ses dates et ses salaires ;
- savoir à partir de quand demander le droit d'option, quand on touche le chômage du régime général ;
- saisir ses contrats, un par un ou en important un tableau, ses employeurs, ses absences, ses formations et ses droits ;
- suivre les paiements et ce que chaque employeur doit encore ;
- voir ses dates dans un calendrier et exporter celles des contrats affichés dans la liste ;
- l'[installer sur son téléphone ou son ordinateur](https://suivre-mon-intermittence.fr/docs/utiliser/installer-sur-un-appareil/), depuis le navigateur.

Elle est multi-utilisateur : on peut la partager avec d'autres intermittents, et chacun ne voit que ses propres données. L'[administrateur du serveur](https://suivre-mon-intermittence.fr/docs/compte/confidentialite/) peut toutefois y accéder techniquement.

**Les calculs sont donnés à titre indicatif :** ils ne sont pas validés par les services de France Travail, qui seul fait foi.

Le [site de présentation](https://suivre-mon-intermittence.fr/) la décrit pour les personnes qui veulent se renseigner avant de l'installer.

### Aperçu

Les noms et les montants des captures sont fictifs.

![Page d'accueil : 372 heures faites, 48 prévues, 36 en attente de signature et 51 manquantes avant la date anniversaire](docs/images/accueil-desktop.png)

| Contrats | Calendrier |
|---|---|
| ![Liste des contrats, à venir puis passés, avec leur signature et leur paiement](docs/images/contrats-desktop.png) | ![Calendrier du mois avec les dates de chaque contrat](docs/images/calendrier-desktop.png) |

L'interface s'adapte au téléphone :

<img src="docs/images/accueil-mobile.png" alt="Page d'accueil sur un téléphone, avec le menu en bas de l'écran" width="280">

### Ce qui est prévu

Ces fonctionnalités ne sont **pas encore disponibles** :

- le nombre de jours indemnisés chaque mois ;
- la préparation de la déclaration d'impôts ;
- la consultation hors ligne ;
- les applications Android, iOS et desktop.

Le détail et l'avancement sont dans le [plan du projet](docs/plan.md), et les changements dans le [journal](CHANGELOG.md).

## Installation

L'application s'installe avec [Docker](https://docs.docker.com/engine/install/) et son module Compose.

Dans un nouveau dossier :

```sh
curl -fLO https://raw.githubusercontent.com/vtabary/suivre-mon-intermittence/main/compose.yml
docker compose up --detach
```

Ouvrir ensuite <http://127.0.0.1:3000> et créer le premier compte, qui sera l'administrateur. **Le faire avant de rendre l'application accessible à d'autres :** tant que ce compte n'existe pas, la première personne qui ouvre la page peut le créer.

Pour mettre à jour, [sauvegarder les données](https://suivre-mon-intermittence.fr/docs/installer/sauvegarde/) puis suivre la page [installation](https://suivre-mon-intermittence.fr/docs/installer/installation/#mettre-à-jour).

Les données sont dans le volume Docker `suivre-mon-intermittence_data`, que **`docker compose down --volumes` efface définitivement**.

## Documentation

La [documentation](https://suivre-mon-intermittence.fr/docs/) est un site à part, dont les pages sont dans [apps/docs](apps/docs/src/content/docs) :

- **Installer :** [installation et données](https://suivre-mon-intermittence.fr/docs/installer/installation/), [sauvegarde et restauration](https://suivre-mon-intermittence.fr/docs/installer/sauvegarde/), [réglages](https://suivre-mon-intermittence.fr/docs/installer/reglages/), [base de données](https://suivre-mon-intermittence.fr/docs/installer/base-de-donnees/), [proxy HTTPS](https://suivre-mon-intermittence.fr/docs/installer/proxy-https/), [fournisseur d'identité](https://suivre-mon-intermittence.fr/docs/installer/fournisseur-identite/), [e-mails](https://suivre-mon-intermittence.fr/docs/installer/e-mails/) ;
- **Administrer :** [invitations et inscriptions](https://suivre-mon-intermittence.fr/docs/administrer/inviter/), [captcha](https://suivre-mon-intermittence.fr/docs/administrer/captcha/), [comptes](https://suivre-mon-intermittence.fr/docs/administrer/comptes/), [mentions légales](https://suivre-mon-intermittence.fr/docs/administrer/mentions-legales/) ;
- **Utiliser :** [premiers pas](https://suivre-mon-intermittence.fr/docs/utiliser/premiers-pas/), puis une page par écran ;
- **Comprendre :** [calcul des heures](https://suivre-mon-intermittence.fr/docs/comprendre/calcul-des-heures/), [confidentialité](https://suivre-mon-intermittence.fr/docs/compte/confidentialite/).

## Développement

L'application est basée sur la stack de développement React et shadcn pour l'interface et node et fastify pour le serveur. La base de données est une base sqlite, ou postgresql au choix. Nx est utilisé pour gérer le projet

L'avancement est suivi dans [docs/plan.md](docs/plan.md).

Pour signaler un problème ou proposer un changement, voir [CONTRIBUTING.md](CONTRIBUTING.md). Pour une faille de sécurité, ne pas ouvrir d'issue : suivre [SECURITY.md](SECURITY.md).

### Prérequis

- Node.js 26 ou plus récent
- pnpm 12 : `npm install -g pnpm@12.30.1`

### Commandes

| Commande | Effet |
|---|---|
| `pnpm install` | installe les dépendances |
| `pnpm serve` | lance le serveur et l'interface en développement ; ouvrir <http://127.0.0.1:5173>, mis à jour à chaque modification |
| `pnpm site` | lance le site de présentation en développement ; ouvrir <http://127.0.0.1:5174> |
| `pnpm documentation` | lance la documentation en développement ; ouvrir <http://127.0.0.1:5175/docs/> |
| `pnpm check` | lance toutes les vérifications ci-dessous |
| `pnpm format` | met en forme le code (`pnpm format:check` pour vérifier seulement) |
| `pnpm lint` | analyse le code avec ESLint |
| `pnpm typecheck` | vérifie les types |
| `pnpm test` | lance les tests |
| `pnpm coverage` | lance les tests et vérifie leur couverture (voir plus bas) |
| `pnpm e2e` | lance les tests de bout en bout (voir plus bas) |
| `pnpm build` | compile le serveur, l'interface et les bibliothèques |
| `pnpm run release minor` | publie une nouvelle version (voir plus bas) |
| `pnpm --filter @smi/api start` | lance le serveur compilé |
| `pnpm --filter @smi/db generate` | crée les migrations après une modification de `libs/db/src/schema.ts` et de `schema-postgresql.ts` |

### Site de présentation

Le site public est une page statique, dans `apps/site`. Il reprend les couleurs et les polices de l'application, ainsi que les captures et les vidéos de `docs/images`, et renvoie vers ce README pour l'installation. Le mettre à jour quand une fonctionnalité ou une règle qu'il décrit change.

### Site de documentation

La documentation pour les utilisateurs et les administrateurs est dans `apps/docs`, générée par [Starlight](https://starlight.astro.build). Chaque page est un fichier Markdown de `apps/docs/src/content/docs`, à ajouter aussi au menu, dans `astro.config.js`. Les couleurs, dans `src/theme.css`, sont celles de l'application.

- Un lien vers une autre page commence par `/docs/`. Un lien vers une page ou un titre qui n'existe pas fait échouer `pnpm build`.
- La recherche fonctionne sur le site compilé, pas avec `pnpm documentation`.

### Publication des sites

Le workflow `.github/workflows/pages.yml` publie le site de présentation et, dans son dossier `docs/`, la documentation sur GitHub Pages à chaque changement sur `main`. Une seule fois, choisir « GitHub Actions » comme source dans les réglages du dépôt, section « Pages ».

Les sites sont servis sur `suivre-mon-intermittence.fr`, déclaré dans cette même section (« Custom domain »). Pour changer de domaine, modifier aussi `site` dans `apps/docs/astro.config.js` et les liens qui le citent.

### Publier une version

Noter les changements visibles par les utilisateurs dans la section `[Unreleased]` de [CHANGELOG.md](CHANGELOG.md) au fil des modifications : le titre reste en anglais, car l'outil le cherche sous ce nom. Puis, sur `main`, sans modification en cours et une fois la CI réussie :

```sh
pnpm run release minor --dry-run
pnpm run release minor
```

La première commande simule, la seconde publie, avec `patch` à la place de `minor` pour une version qui ne contient que des corrections. [release-it](https://github.com/release-it/release-it), réglé dans `.release-it.json`, change la version du `package.json` principal, date la section du journal, crée le commit et le tag, les pousse, puis crée la release GitHub avec le texte de cette section. Il demande une confirmation avant le commit, le tag, le push et la release.

Le tag lance ensuite `.github/workflows/release.yml`, qui essaie l'image Docker sur `amd64` et `arm64`, puis la publie sur `ghcr.io/vtabary/suivre-mon-intermittence` avec les tags de la version (`0.1.0`), de la série (`0.1`) et `latest`. Si la publication échoue, la relancer sans refaire de version : `gh workflow run release.yml -f tag=v0.1.0`.

Il faut être connecté à GitHub avec [`gh`](https://cli.github.com) (`gh auth login`). Les paquets internes gardent la version `0.0.0`.

Une migration publiée dans une version ne doit plus être modifiée ni renumérotée : en ajouter une autre.

### Image Docker locale

`compose.yml` télécharge l'image publiée. Pour construire celle du dépôt, ajouter `compose.build.yml` :

```sh
docker compose --file compose.yml --file compose.build.yml up --build --detach
```

### Configuration du serveur

Hors Docker, le serveur se règle par variables d'environnement, toutes facultatives. L'image Docker fixe elle-même `HOST`, `PORT`, `DATA_DIR` et `WEB_DIR`.

| Variable | Défaut | Effet |
|---|---|---|
| `HOST` | `127.0.0.1` | adresse d'écoute ; `0.0.0.0` rend le serveur accessible depuis le réseau |
| `PORT` | `3000` | port d'écoute ; en développement, l'interface s'y adapte |
| `DATABASE_URL` | aucun | adresse d'une base PostgreSQL existante, qui commence par `postgresql://` ; sans elle, l'application utilise SQLite. Le mot de passe peut être donné à part, dans `PGPASSWORD` |
| `DATA_DIR` | `data` | dossier de la base SQLite et de la clé `auth-secret` ; un chemin relatif part du dossier de lancement, soit `apps/api/data` avec les commandes ci-dessus |
| `WEB_DIR` | aucun | dossier de l'interface compilée à distribuer ; sans lui, le serveur ne fournit que l'API |
| `TRUSTED_PROXIES` | aucun | adresses IP ou plages CIDR des proxys dont les en-têtes `X-Forwarded-*` sont pris en compte, séparées par des virgules |
| `HSTS` | `true` | envoi de `Strict-Transport-Security` (30 jours, sans les sous-domaines) aux requêtes arrivées en HTTPS ; `false` pour ne pas l'envoyer |
| `PUBLIC_URL` | aucun | adresse de l'application dans le navigateur, sans chemin ; obligatoire avec OIDC, SMTP et les passkeys ; en développement, `http://127.0.0.1:5173`, ou `http://localhost:5173` pour essayer les passkeys |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | aucun | fournisseur d'identité ; à renseigner tous les trois |
| `OIDC_LABEL` | `OpenID` | nom du fournisseur affiché sur les boutons |
| `SMTP_HOST`, `SMTP_FROM` | aucun | serveur d'envoi et adresse de l'expéditeur ; à renseigner tous les deux |
| `SMTP_USER`, `SMTP_PASSWORD` | aucun | identifiant et mot de passe du serveur d'envoi, facultatifs |
| `SMTP_SECURITY`, `SMTP_PORT` | `starttls`, `587` | chiffrement (`starttls`, `tls` ou `none`) et port |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | aucun | clés de Cloudflare Turnstile, qui remplace alors le calcul du captcha ; à renseigner toutes les deux |
| `MATOMO_URL`, `MATOMO_SITE_ID` | aucun | adresse de Matomo et numéro du site, pour compter les pages ouvertes ; à renseigner tous les deux |
| `LOG_LEVEL` | `info` | détail des journaux : `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent` |

La clé `auth-secret` et, sans `DATABASE_URL`, la base `smi.sqlite` sont créées dans `DATA_DIR` au premier lancement, et les migrations en attente sont appliquées à chaque démarrage.

`GET /api/health` indique l'état du serveur et de la base : code 200 si tout fonctionne, 503 sinon.

Les mots de passe, les sessions et la désactivation des comptes reposent sur [Better Auth](https://www.better-auth.com), configurée dans `apps/api/src/auth/auth.ts`. L'interface appelle ses routes, sous `/api/auth`, avec le client de la bibliothèque. Seules celles listées dans `apps/api/src/routes/auth.ts` sont ouvertes : une route ajoutée par une mise à jour, ou inutile à l'application, répond 404.

Les règles que la bibliothèque n'a pas sont dans un plugin, `apps/api/src/auth/rules.ts` : premier compte administrateur, invitations et inscriptions libres, refus d'un code de double authentification déjà utilisé, confirmation d'une adresse par le seul titulaire du compte, annulation des liens et alerte quand le mot de passe ou l'adresse change, mot de passe exigé pour changer d'adresse (`email-change.ts`), suppression de son compte refusée à l'administrateur et soumise au mot de passe. Pour le reste, l'application garde le fonctionnement de la bibliothèque : limites de requêtes, ou connexion récente exigée par certaines actions.

Le captcha facultatif (`apps/api/src/auth/captcha.ts`) est par défaut une preuve de travail, sans service extérieur. Le serveur refuse le formulaire avec le code `CAPTCHA_REQUIRED` ; l'interface (`apps/web/src/lib/captcha.ts`) demande alors un défi à `GET /api/captcha`, le résout et renvoie le formulaire avec l'en-tête `X-Captcha-Response`. Un défi est signé, valable 5 minutes et utilisable une fois. Une route de Better Auth est protégée si elle a `hasCaptcha` dans `apps/api/src/routes/auth.ts`. Avec les clés de Turnstile, le défi est remplacé par le widget de Cloudflare (`apps/web/src/lib/turnstile.ts`), dont le jeton est vérifié par le plugin captcha de Better Auth (`apps/api/src/auth/turnstile.ts`). Pour essayer en développement, Cloudflare publie des [clés de test](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

Le fournisseur OIDC (`apps/api/src/auth/oidc.ts`) n'est interrogé que lorsqu'une personne se connecte avec lui : s'il est en panne, il n'empêche ni le démarrage, ni la connexion par mot de passe.

Les e-mails (`apps/api/src/email`) partent avec [Nodemailer](https://nodemailer.com), en HTML et en texte. Leur contenu est dans `messages.ts` et leur mise en page dans `layout.ts` : les styles sont écrits sur chaque élément, car certaines messageries ignorent les feuilles de style, et aucune image n'est chargée. Ceux que personne n'attend à l'écran sont envoyés après la réponse : un serveur d'envoi en panne ne bloque rien, et la durée de la réponse ne révèle pas si un compte existe. La réponse d'un serveur qui refuse un message n'est écrite dans les journaux que pour le message d'essai, car elle peut citer le lien refusé.

Pour essayer en développement, lancer [Mailpit](https://mailpit.axllent.org), qui garde les messages sans les distribuer, puis ouvrir <http://127.0.0.1:8025> :

```sh
docker run --rm -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 axllent/mailpit:v1.35.1
PUBLIC_URL=http://127.0.0.1:5173 SMTP_HOST=127.0.0.1 SMTP_PORT=1025 SMTP_SECURITY=none SMTP_FROM=smi@example.org pnpm serve
```

Toute route sous `/api` exige une session, sauf si elle est déclarée avec `config: { public: true }`. Si l'envoi d'e-mails est configuré, elle exige aussi une adresse confirmée, sauf pour l'administrateur et pour les routes déclarées avec `unconfirmed: true`, qui servent à confirmer ou à corriger l'adresse. Celles sous `/api/admin` et `/api/auth/admin` sont réservées à l'administrateur. Les requêtes de modification venant d'un autre site sont refusées.

Les en-têtes de sécurité sont dans `apps/api/src/security-headers.ts`. La `Content-Security-Policy` n'autorise que les fichiers de l'application, `challenges.cloudflare.com` si Turnstile est configuré, et l'envoi vers `matomo.php` si Matomo l'est : un script écrit dans la page ou venant d'un autre site est bloqué, et un test de bout en bout échoue si une page tente ce qu'elle interdit. Elle ne s'applique pas avec `pnpm serve`, où Vite sert l'interface.

Les données personnelles portent l'identifiant de leur compte (`user_id`). Les dépôts, dans `apps/api/src/repositories`, l'exigent en paramètre, et l'élément d'un autre compte répond 404, comme s'il n'existait pas. Chaque route de ce type a un test d'isolation entre deux comptes. Supprimer un compte efface ses données par les clés étrangères (`onDelete: 'cascade'`) : toute nouvelle table de ce type doit en avoir une, et un test échoue si elle n'est pas remplie puis vidée.

Les accès à la base sont asynchrones. Les vérifications suivies d'une écriture se font dans `db.transaction`, dont toutes les requêtes doivent passer par le paramètre `tx` : celles faites avec `db` attendraient sans fin la transaction en cours avec SQLite, et n'en feraient pas partie avec PostgreSQL. Les transactions passent l'une après l'autre sur les deux bases : ce que l'une vérifie reste vrai jusqu'à sa fin.

Le même code sert aux deux bases. Il lit donc les tables dans `db.tables`, qui sont celles de la base ouverte. Chaque table est décrite deux fois, dans `libs/db/src/schema.ts` pour SQLite et `libs/db/src/schema-postgresql.ts` pour PostgreSQL, et un test vérifie que les deux fichiers concordent. Sans `orderBy`, PostgreSQL ne garantit aucun ordre.

Les tests utilisent SQLite, ou PostgreSQL si `TEST_DATABASE_URL` désigne un serveur où ils peuvent créer et supprimer leurs propres bases :

```sh
docker run --rm --detach --name smi-test -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:18-alpine
TEST_DATABASE_URL=postgresql://postgres:test@127.0.0.1:55432/postgres pnpm test
docker stop smi-test
```

### Interface

L'interface s'adapte au téléphone et à l'ordinateur (`apps/web/src/layout/app-layout.tsx`). Sur ordinateur, une colonne à gauche contient le bouton « Ajouter un contrat », toutes les pages et, en bas, le menu du compte : apparence claire, sombre ou identique à celle de l'appareil, administration, réglages, page « À propos » (nature indicative des calculs, confidentialité, code source, licence) et déconnexion. Sur téléphone, une barre en bas de l'écran mène aux pages principales et à l'ajout d'un contrat ; l'avatar, qui porte les initiales tirées de l'adresse e-mail, ouvre la page « Menu » (`/menu`) avec tout le reste. Le nombre affiché à côté de « Paiements » est celui des contrats passés à payer. L'accueil affiche le tableau de bord : la jauge (`progress-gauge.tsx`), le détail du calcul dans un tiroir (`/calcul`), ce qu'il y a à faire, les prochaines dates, les heures par mois (chaque mois mène à la liste des contrats, filtrée sur sa période) et l'annexe du prochain droit. Le calendrier (`month-calendar.tsx`) relie les jours d'un même contrat par une barre, calculée semaine par semaine (`listBars`), et liste à côté les contrats, absences et formations du mois. La page des contrats sépare ceux qui sont passés des autres ; ses filtres (`contract-filter.ts`) sont dans l'adresse de la page. La page des paiements (`payments-page.tsx`) groupe les contrats par employeur, dans trois listes : à payer, à venir et payés. Le jour du paiement appartient au contrat (`contract.paid_on`) ; la liste et l'employeur choisis sont aussi dans l'adresse. La page « Droits et absences » (`entitlements-page.tsx`) réunit le droit en cours, les droits précédents, les absences et formations, et les règles.

L'assistant de première connexion (`onboarding-page.tsx`, sous `/bienvenue`) couvre tout l'écran (`isAlone` dans `routes.tsx`). L'accueil y mène tant que le compte n'a ni avancement enregistré, ni droit, ni contrat, ni absence ou formation (`isFirstUse` dans `onboarding.ts`). Ses étapes enregistrent de vrais droits, contrats et absences, par les mêmes routes que les autres pages. La table `onboarding` ne garde que l'étape atteinte, la situation et le métier (`GET` et `PUT /api/onboarding`), pour reprendre depuis n'importe quel appareil.

La mesure d'audience facultative (`apps/web/src/lib/audience.ts`) envoie les pages ouvertes à l'[API HTTP de Matomo](https://developer.matomo.org/api-reference/tracking-api), sans charger son script ni utiliser de cookie. Elle n'envoie que le chemin déclaré dans `routes.tsx`, comme `/contrats/:id`, jamais l'adresse réelle : ne pas y ajouter le titre de la page, qui peut contenir des données personnelles. Le serveur donne l'adresse de Matomo dans `GET /api/sign-in-options`.

Couleurs et polices : les couleurs sont des variables de `apps/web/src/index.css`, en clair et en sombre. Utiliser leurs classes (`bg-annex10-soft`, `text-success`…) plutôt que les couleurs de Tailwind. `destructive` est le rouge d'un texte ou d'un contour, `danger` celui d'un fond. Les titres sont en Bricolage Grotesque et le texte en Geist, deux polices sous licence OFL livrées avec l'application : le navigateur ne les demande pas à un autre site.

La page « Mentions légales et confidentialité » (`apps/web/src/pages/legal-notice-page.tsx`) est la seule que `SessionGate` affiche aussi sans session. Son texte décrit ce que l'application enregistre et transmet : le mettre à jour avec toute nouvelle donnée personnelle, tout nouveau cookie ou tout nouvel envoi vers un service extérieur. L'administrateur n'en remplit que les coordonnées et un complément.

En développement, l'interface transmet au serveur les requêtes vers `/api`. Dans l'image Docker, c'est le serveur qui distribue l'interface compilée.

Couleur des boutons : `destructive` (rouge) pour une action qui supprime, retire, révoque ou désactive, y compris le bouton qui ouvre sa confirmation ; `default` (couleur principale) pour valider un formulaire ; `outline` pour le reste, dont « Annuler ».

Icône des boutons : une icône [Lucide](https://lucide.dev) précède le texte quand elle aide à reconnaître l'action, toujours la même pour une même action (`Plus` pour ajouter, `Pencil` pour modifier, `Trash2` pour supprimer ou retirer, `Save` pour enregistrer, `Download` pour télécharger, `Upload` pour importer, `ArrowLeft` pour revenir). « Annuler », « Fermer » et « Continuer » n'en ont pas.

Actions occasionnelles : télécharger, importer, exporter ou réinitialiser se place dans un menu ⋮ (`ActionsMenu`), à côté de l'élément concerné, sauf l'image de l'avancement, qui a son bouton sur l'accueil, et l'import et l'export des contrats, qui ont le leur sur un grand écran. Les actions courantes (ajouter, modifier, supprimer) gardent leur bouton.

Les composants de `apps/web/src/components/ui` viennent de [shadcn/ui](https://ui.shadcn.com), dans sa version basée sur [Base UI](https://base-ui.com) (style `base-vega`), avec les couleurs et les tailles de l'application. Un lien qui ressemble à un bouton utilise `ButtonLink` : le `Button` de Base UI serait annoncé comme un bouton. Pour ajouter un composant, lancer `pnpm dlx shadcn@latest add <composant>` depuis `apps/web`, puis `pnpm format`.

Le logo est dans `apps/web/src/components/logo.tsx`, le favicon et l'icône pour téléphone dans `apps/web/public`. `apps/web/assets/app-icon.svg` est la source de `apple-touch-icon.png` (180 × 180 px), de `icon-maskable-512.png` et, avec des coins arrondis (`rx="38"` sur le fond), de `icon-192.png` et `icon-512.png` : les régénérer si elle change. `docs/images/logo-light.svg` et `logo-dark.svg` sont des copies du logo pour ce README et la documentation, et `apps/docs/public/favicon.svg` une copie du favicon : les mettre à jour avec eux.

L'application est installable (PWA) grâce à `manifest.webmanifest` et `service-worker.js`, dans `apps/web/public`. Le service worker n'est actif qu'une fois l'interface compilée, en HTTPS ou sur `localhost`. Il ne garde que `offline.html`, affichée quand le serveur est injoignable : changer `cacheName` à chaque modification de cette page. L'état de l'installation est dans `apps/web/src/lib/install.ts` ; le menu utilisateur ne la propose que sur un téléphone ou une tablette, reconnus au navigateur et non à la taille de l'écran.

Les formulaires d'ajout et de modification s'ouvrent dans un tiroir (`FormDrawer`, à partir du composant « drawer » de shadcn), par-dessus la page : depuis le bas sur un téléphone, depuis la droite sur un écran plus large. Chaque tiroir est une route enfant de la page qu'il recouvre, pour que le retour en arrière le ferme et que son adresse puisse être rechargée.

Le formulaire d'un contrat fait exception : il a sa propre page (`contract-page.tsx`), qui revient à la liste ou au calendrier selon son adresse. Il montre à côté des champs, ou en bas d'un petit écran à la place de la navigation (`hasOwnBar` dans `routes.tsx`), ce que le contrat apporte au prochain droit (`contract-summary.tsx`). La logique de la saisie est dans `contract-draft.ts`. « Ajouter un employeur » y ouvre un tiroir, dont le résultat est aussitôt choisi.

### Couverture des tests

`pnpm check` refuse un changement qui fait baisser la part des instructions du code exécutées par les tests unitaires, tous projets réunis. Un fichier sans aucun test compte aussi. Les tests de bout en bout ne sont pas mesurés.

Le minimum est dans `coverage.json`, que lit aussi le badge en haut de cette page. Quand le taux monte, `pnpm check` met ce fichier à jour : le commiter avec le changement. Il ne le baisse jamais. Supprimer du code bien testé peut faire baisser le taux : ajouter alors des tests ailleurs.

Pour voir les lignes qui manquent, ouvrir `coverage/index.html` dans le dossier du projet concerné. La référence est mesurée avec SQLite. Le calcul est dans `scripts/coverage.js`, et les fichiers mesurés sont choisis dans `vitest.shared.ts`.

### Tests de bout en bout

`pnpm e2e` construit l'image Docker, la lance sur un volume vide, crée le compte administrateur et parcourt l'application avec [Playwright](https://playwright.dev), en tailles ordinateur et téléphone. Il vérifie aussi que les données survivent au remplacement du conteneur, la double authentification, une passkey avec un authentificateur virtuel, la connexion OIDC avec un fournisseur [Dex](https://dexidp.io), et l'envoi d'e-mails avec le serveur de test [Mailpit](https://mailpit.axllent.org), ajoutés par `apps/e2e/compose.yml`. Tout est supprimé à la fin, sans toucher à une instance déjà installée sur la machine.

`E2E_DATABASE=postgresql pnpm e2e` fait la même chose avec PostgreSQL, installé par `compose.postgresql.yml`.

Il faut Docker et, la première fois, le navigateur de test : `pnpm --filter @smi/e2e exec playwright install --only-shell chromium`. Les ports `3100`, `3101` et `3102` sont utilisés, ou ceux des variables `E2E_PORT`, `E2E_OIDC_PORT` et `E2E_MAIL_PORT`.

Sur GitHub, `.github/workflows/ci.yml` lance `pnpm check` et `pnpm e2e` à chaque modification de `main` et à chaque pull request, ainsi que les tests du serveur et de bout en bout avec PostgreSQL.

### Organisation

| Dossier | Contenu |
|---|---|
| `apps/api` | serveur Fastify |
| `apps/web` | interface React |
| `apps/site` | site de présentation |
| `apps/docs` | documentation des utilisateurs et des administrateurs |
| `apps/e2e` | tests de bout en bout |
| `libs/db` | schémas de la base, migrations et connexion, pour SQLite et PostgreSQL |
| `libs/rules` | calculs réglementaires, sans aucune dépendance |
| `libs/schemas` | schémas de validation partagés entre le serveur et l'interface |

Chaque projet déclare une étiquette `scope:…` dans son `package.json`. ESLint s'en sert pour refuser les dépendances non prévues entre projets (voir `eslint.config.js`).

### Calcul des heures

`libs/rules` compte les heures retenues pour les 507 h. Le tableau de bord les affiche ; `apps/web/src/lib/progress.ts` lui transmet les données saisies et rédige les explications.

- `referencePeriod` donne les 365 jours qui se terminent à une fin de contrat, ce jour compris.
- `neutralizedDays` donne les jours de maladie entre deux contrats, que `referencePeriod` saute : la période commence plus tôt d'autant. Les mois concernés deviennent des mois partiels.
- `countHours` additionne les heures des annexes 8 et 10 sur cette période, avec le détail par mois, la répartition par annexe et l'annexe retenue. À égalité, aucune annexe n'est retenue et le total le plus bas est donné. Il ajoute l'enseignement, les formations et les absences, qui ont leurs propres limites et ne changent pas l'annexe retenue.
- `findRights` cherche les heures qui ouvrent un droit le jour d'un examen : à partir de la dernière fin de contrat, puis des précédentes, dans les 12 mois. Après un premier droit, la période peut s'allonger par tranches de 30 jours, contre 42 h de plus à chaque fois, sans remonter avant le droit précédent. Si rien ne suffit, la recherche sur 365 jours depuis le dernier contrat est donnée.
- `findCatchUp` signale la clause de rattrapage, de 338 à 506 h, avec le nombre de droits ouverts en dix ans.
- `trackProgress` sépare ces heures entre faites, prévues, en attente de signature et manquantes. Sous un plafond, les contrats signés passent d'abord. `doneCount` donne le décompte des seules dates faites, sur la même période, pour comparer l'annexe avec et sans les dates prévues, et `signedCount` celui sans les dates prévues des contrats non signés.
- `anniversaryOf` et `examinationDate` donnent la date anniversaire et le jour de l'examen, reporté à la fin des contrats d'annexe 8 ou 10 en cours ce jour-là.

Les plafonds mensuels sont de 28 cachets (336 h) en annexe 10, et de 208 h en annexe 8, ou 250 h avec plusieurs employeurs dans le mois. Si la période ne couvre qu'une partie du mois, le plafond est divisé par 20,8 puis multiplié par le nombre de jours couverts, sans jamais dépasser 28 cachets en annexe 10.

Limites : une saisie en heures compte entièrement à sa date, même si elle couvre plusieurs jours ou plusieurs mois. Un contrat qui se termine après la période n'est pas compté, sauf un contrat d'enseignement quand l'annexe 10 est retenue. Les heures d'une formation à cheval sur le début ou la fin de la période sont réparties également entre ses jours, faute de règle connue. Les absences s'ajoutent aux plafonds mensuels, les sources ne disant pas s'ils les concernent. Lors d'une réadmission, seules comptent les dates postérieures à la fin de contrat du droit précédent, même si leur contrat avait commencé avant. L'ancienneté exigée par la clause de rattrapage peut aussi se prouver par 2 535 h en dix ans, ou avoir déjà servi à une clause précédente : l'application ne le vérifie pas. La recherche des 507 h pendant les six mois de rattrapage n'est pas gérée.

Sources : [guide France Travail](https://www.francetravail.fr/files/live/sites/PE/files/fichiers-en-telechargement/fichiers-en-telechargement---dem/GUIDE-INTERMITTENT.pdf) et [circulaire Unédic 2018-04](https://www.unedic.org/ged/documents/circulars/pdf/PRE-CIRC-Circulaire%202018-04%20du%207%20f%C3%A9vrier%202018.pdf).

### Calcul de l'allocation

`estimateAllowance`, dans `libs/rules/src/allowance`, part de la recherche de `trackProgress` et des bruts des contrats. `apps/web/src/lib/allowance.ts` les lui transmet.

- `referenceSalary` additionne les bruts de la période, contrat par contrat sous le plafond des cotisations, puis retire de la moyenne les jours de maternité, d'adoption et d'affection de longue durée hors contrat. Il compte aussi les dates sans brut.
- `dailyAllowance` calcule les parties A, B et C, le plancher et le plafond. Les fractions de centime sont ignorées, comme dans le guide de France Travail (exemples 6 et 7), alors que l'Unédic les arrondit.
- `pensionContribution` et `deductions` passent au brut puis au net.
- `findOption` cherche le premier jour où un droit du régime général peut être abandonné pour un droit d'annexe 8 ou 10 : aujourd'hui, le lendemain d'une fin de contrat prévue, ou plus tard quand le reste à toucher a assez baissé (`remainingGeneralDays`). Il vérifie les heures avec `findRights`, puis le montant. `apps/web/src/lib/option.ts` rédige le résultat. Ces droits sont enregistrés dans la même table, avec l'annexe `general` et `remainingDays`, compté à la date `remainingOn` : `generalRightsEnd` en déduit la fin de droits au plus tôt, et `estimateGeneralEnd` celle qui tient compte des salaires saisis depuis ; `Career.generalOpenings` empêche de réutiliser leurs heures.
- `estimateWaiting` compte les jours de franchise congés payés et salaires, et les répartit par mois (exemples 10 et 11 du guide, exemple 24 de la circulaire Unédic). Les jours travaillés sont estimés à partir des dates et des heures saisies. Les franchises notifiées, elles, sont enregistrées avec le droit (`paidLeaveWaitingDays` et `salaryWaitingDays`) et servent à la projection mensuelle.

`projectBenefits`, dans `libs/rules/src/compensation`, estime chaque mois du droit en cours. `apps/web/src/lib/projection.ts` lui transmet le droit saisi, les contrats de tous les régimes et les absences.

- `monthBenefit` applique le seuil de jours de travail, les jours non indemnisables et le plafond de cumul (exemple 12 du guide, exemples 25 à 27 de la circulaire Unédic).
- `projectBenefits` découpe le droit en mois civils, puis retire le délai d'attente et les franchises des jours restants. Ce qu'un mois ne peut pas retirer passe au suivant (exemple 24 de la circulaire).
- `projectGeneralBenefits` fait de même pour un droit au chômage du régime général, avec les règles d'`estimateGeneralEnd` : 30 jours par mois, moins ceux que valent 70 % des salaires. `projectGeneral`, dans `apps/web/src/lib/general-end.ts`, lui transmet le droit et les dates.

Les montants et les taux sont dans `libs/rules/src/parameters`, un fichier par sujet, avec leur date d'effet et leur source. **À compléter à chaque hausse du SMIC et chaque année pour le plafond de la sécurité sociale**, avec `LAST_KNOWN_YEAR` : au-delà, les derniers montants connus sont utilisés et l'interface le signale. Les règles, les limites et les sources sont dans la [documentation](https://suivre-mon-intermittence.fr/docs/comprendre/calcul-de-l-allocation/).

## Licence

Copyright © 2026 Vincent Tabary.

L'application est un logiciel libre, sous licence [GNU AGPL, version 3](LICENSE) (`AGPL-3.0-only`), fournie sans aucune garantie. Chacun peut l'utiliser, la modifier et la redistribuer, même à des fins commerciales, à condition de :

- conserver le copyright et la licence ;
- signaler ses modifications, avec leur date, dans une version redistribuée ;
- fournir le code source complet, sous la même licence, à ceux qui reçoivent l'application ou qui utilisent une version modifiée par le réseau.

Ce résumé ne remplace pas le texte de la licence. Prévenir l'auteur d'une modification n'est pas obligatoire, mais apprécié.

## Utilisation de l'IA

Cette application (corrections, nouvelles fonctionnalités, tests et documentation) a été écrite avec l'aide de [Claude Code](https://claude.com/claude-code), un assistant de programmation par IA d'Anthropic. Le mainteneur a dirigé ce travail, pris les décisions de conception et validé les changements avant de les commiter.
