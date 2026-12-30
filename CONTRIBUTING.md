# Contribuer

Merci de votre intérêt pour Suivre mon intermittence ! Une idée, un bug signalé ou une règle de calcul corrigée sont aussi utiles que du code.

Les échanges suivent le [code de conduite](CODE_OF_CONDUCT.md).

## Signaler un problème ou proposer une idée

Ouvrir une [issue](https://github.com/vtabary/suivre-mon-intermittence/issues), en vérifiant d'abord qu'elle n'existe pas déjà.

- **Pour un bug** : indiquer les étapes pour le reproduire, le résultat attendu, le résultat obtenu, le navigateur et la base utilisée (SQLite ou PostgreSQL).
- **Pour une erreur de calcul** : donner un exemple chiffré et la source officielle de la règle (France Travail, Unédic, impôts).
- **Pour une idée** : regarder d'abord [docs/plan.md](docs/plan.md), qui liste ce qui est prévu.

Le dépôt est public : tout ce qui est écrit dans une issue ou une pull request est visible par tous. Ne jamais y publier de données personnelles : remplacer les noms, les montants et les numéros par des exemples, y compris dans les captures d'écran et les journaux.

**Pour une faille de sécurité**, ne pas ouvrir d'issue : utiliser le [signalement privé de GitHub](https://github.com/vtabary/suivre-mon-intermittence/security/advisories/new), que seul le mainteneur peut lire. Attendre qu'un correctif soit publié avant d'en parler.

## Proposer du code

Pour un changement important, ouvrir une issue avant de commencer, afin de se mettre d'accord sur la solution.

1. Créer une copie (« [fork](https://github.com/vtabary/suivre-mon-intermittence/fork) ») du dépôt, puis une branche à partir de `main`.
2. Installer Node.js, pnpm et les dépendances : voir [Développement](README.md#développement).
3. Faire le changement, avec ses tests.
4. Lancer `pnpm format`, puis `pnpm check`. Il refuse une baisse de la [couverture des tests](README.md#couverture-des-tests) ; si elle monte, commiter aussi `coverage.json`.
5. Si l'interface ou un parcours change, lancer aussi `pnpm e2e`, qui demande Docker : voir [Tests de bout en bout](README.md#tests-de-bout-en-bout).
6. Ouvrir une pull request vers `main`, qui explique le besoin et la solution. Pour un changement visible, ajouter une capture sur ordinateur et une sur téléphone.

Une pull request traite un seul sujet. GitHub y relance les vérifications, avec SQLite et PostgreSQL.

## Conventions

**Langues**

- En anglais : le code, ses commentaires, les noms de fichiers et les messages de commit.
- En français : l'interface, le README et le reste de la documentation.

**Commits**

Le message commence par un type (`feat`, `fix`, `refactor`, `style`, `docs`, `build` ou `chore`), suivi d'un résumé à l'impératif. Le corps, facultatif, explique le changement. L'adresse e-mail des commits sera publique : GitHub fournit une [adresse anonyme](https://docs.github.com/fr/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address) pour garder la sienne privée.

```
feat: separate the years in the list of contracts

Show the calendar year between the contracts, according to their start.
```

**Code**

Un fichier fait 300 lignes au plus en règle générale. Au-delà, séparer les composants ou la logique dans d'autres fichiers.

**Interface**

- Elle doit fonctionner sur téléphone et sur ordinateur, au clavier et avec un lecteur d'écran.
- Toute règle ou limite est expliquée à l'écran, là où elle s'applique.
- Tout résultat de calcul rappelle qu'il est donné à titre indicatif.
- Les formulaires d'ajout et de modification s'ouvrent dans un tiroir, sauf celui d'un contrat, qui a sa propre page.
- Les composants viennent de shadcn/ui, dans sa version basée sur Base UI.

Les boutons, les icônes et les menus suivent les règles de la section [Interface](README.md#interface) du README.

**Calculs**

- Les règles sont dans `libs/rules`, sans aucune dépendance.
- Une règle ajoutée ou modifiée cite sa source officielle et a des tests, cas limites compris.

**Données**

- Toute route qui lit ou modifie des données personnelles a un test d'isolation entre deux comptes.
- Un changement de la base se fait dans les deux schémas, SQLite et PostgreSQL, avec les migrations créées par `pnpm --filter @smi/db generate`.

**Documentation**

Une fonctionnalité ajoutée ou modifiée met à jour la [documentation](README.md#site-de-documentation), ou le README pour le développement, dans la même pull request. Un changement visible par les utilisateurs est aussi noté dans le [journal des changements](CHANGELOG.md).

## Licence des contributions

Le projet est sous licence [GNU AGPL, version 3](LICENSE). En proposant une contribution, vous acceptez qu'elle soit distribuée sous cette licence, et vous confirmez avoir le droit de la proposer. Vous en restez l'auteur.
