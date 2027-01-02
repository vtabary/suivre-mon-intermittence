# Plan : Suivre mon intermittence

## Context

Le dépôt ne contient que `README.md` (aucun commit). Objectif : une application auto-hébergée et multi-utilisateur qui permet à un intermittent (annexes 8 et 10) de :
- suivre ses cachets et heures : faits, prévus, manquants pour atteindre 507 h à la date anniversaire ;
- estimer son allocation ;
- préparer sa déclaration de revenus.

Imposé par le README : React + shadcn, Node + Fastify, SQLite, Nx. PostgreSQL est proposé en option (étape 16 bis).
Vos choix : Capacitor (mobile) + Tauri (desktop), consultation hors ligne, comptes sur invitation (inscription libre activable par l'administrateur), connexion locale ou OIDC, impôts jusqu'à l'estimation du montant.

**Principe directeur :** les règles vivent dans une bibliothèque pure et testée, avec des paramètres datés. L'interface et l'API ne font que l'appeler.

## Fonctions demandées

- **Paiement des contrats** : un contrat se paie en entier, il est « à payer » ou « payé le … ». Marquage possible sur plusieurs contrats à la fois, filtre des impayés, total restant dû par employeur. Un contrat peut être payé avant d'être terminé. « À payer » est en gris jusqu'à la fin du contrat, puis en rouge ; « payé » est en vert.
- **Annexe de la prochaine année indemnisée** : affichée sur le tableau de bord avec la répartition des heures (ex. « Annexe 10 : 320 h, annexe 8 : 210 h »). Deux valeurs si elles diffèrent : selon les dates faites, et selon les dates faites + prévues. Mention « provisoire » tant que les 507 h ne sont pas atteintes. L'égalité n'est pas traitée par le guide : signalée, sans trancher.
- **Calendrier** : vues mois et année, dates passées et à venir distinguées, absences et formations, repères d'annexe, de paiement et de date anniversaire, totaux du mois. Un clic ouvre la date ou en crée une.
- **Écran d'administration** : interrupteurs « inscriptions libres » (comptes locaux) et « inscription par OIDC », désactivés par défaut, création, copie et révocation des liens d'invitation, liste et désactivation des comptes. Sans SMTP configuré, le lien est à transmettre soi-même.
- **Connexion OIDC** : en plus des comptes locaux, pour un fournisseur compatible (Authentik, Authelia, Keycloak…).
  - Un fournisseur par instance, configuré par variables d'environnement (adresse, identifiant client, secret, libellé du bouton). L'écran d'administration affiche son état, jamais le secret.
  - Flux Authorization Code + PKCE, avec `state` et `nonce`, via le module OAuth générique de Better Auth ; vérifier d'abord qu'il contrôle bien le `nonce`.
  - Un compte est reconnu par le couple émetteur + `sub`, jamais par l'e-mail seul, pour éviter une prise de contrôle. Un compte local existant se lie depuis le profil, une fois connecté.
  - Interrupteur « inscription par OIDC » dans l'écran d'administration, désactivé par défaut et indépendant des « inscriptions libres », qui ne concernent que les comptes locaux :
    - activé : la première connexion d'une personne inconnue crée son compte ;
    - désactivé : seuls les comptes déjà liés se connectent ; une personne inconnue est refusée avec un message clair, sauf si elle arrive par un lien d'invitation valide.
  - Le désactiver ne bloque pas les comptes OIDC existants.
  - Le premier administrateur reste un compte local, avec un accès de secours si le fournisseur est en panne.
- **Envoi d'e-mails (SMTP)** : facultatif. Sans lui, tout continue de fonctionner avec des liens à transmettre soi-même.
  - Configuré par variables d'environnement (serveur, port, chiffrement, identifiant, mot de passe, expéditeur), avec l'adresse publique de l'application : les liens envoyés ne doivent jamais être construits à partir de l'en-tête `Host` de la requête. L'écran d'administration affiche l'état et permet d'envoyer un message d'essai, sans jamais montrer le mot de passe.
  - Invitation envoyée à une adresse, en plus du lien à copier.
  - « Mot de passe oublié ? » sur l'écran de connexion : la personne reçoit elle-même un lien de réinitialisation. Vaut aussi pour l'administrateur, qui n'a sinon aucun recours. La réponse est la même que le compte existe ou non, et les demandes sont limitées.
  - Confirmation de l'adresse e-mail par un lien, une fois connecté au compte : le mot de passe oublié n'écrit qu'aux adresses confirmées, car une adresse mal saisie donnerait l'accès au compte à un inconnu. Une invitation reçue par e-mail vaut confirmation si le compte garde cette adresse. Un membre ne peut pas utiliser l'application avant cette confirmation ; l'administrateur le peut, pour corriger un serveur d'envoi en panne.
  - Alerte de sécurité quand le mot de passe est changé ou réinitialisé.
- **Double authentification et passkeys** : facultatives, activées par chacun depuis ses réglages.
  - Code temporaire d'une application d'authentification, avec des codes de secours affichés une seule fois. Le secret est chiffré par la clé `auth-secret`, à sauvegarder avec la base.
  - Passkeys (empreinte, visage, clé de sécurité) : elles exigent HTTPS et un nom de domaine fixe, sauf sur `localhost`. Sans l'adresse publique configurée, l'option est masquée.
  - En cas de perte de l'appareil : codes de secours, ou désactivation par l'administrateur. L'administrateur, lui, dépend de ses codes de secours.
  - Une connexion par OIDC ne redemande pas de code : c'est au fournisseur de l'exiger.
- **Export des cachets** : depuis la liste des contrats, avec ses filtres (période, employeur, libellé, annexe, paiement, statut), en CSV (compatible LibreOffice et Excel). Colonnes : date, employeur, libellé, base (cachet ou heures), répétition, heures (12 h par cachet, avant plafonds), annexe, brut, payé le, début et fin du contrat, statut.

## Architecture (monorepo Nx, TypeScript strict, pnpm)

```
apps/
  api/       Fastify, sert aussi le build web en production
  web/       React + Vite + Tailwind + shadcn, TanStack Query, React Router
  mobile/    Capacitor (Android, iOS), réutilise le build web
  desktop/   Tauri, réutilise le build web
  site/      site public de présentation, publié sur GitHub Pages
  docs/      documentation (Starlight), publiée avec lui
  e2e/       tests Playwright, contre l'image Docker
libs/
  rules/     calculs purs : affiliation, allocation, indemnisation, impôts
  schemas/   schémas Zod partagés API / web
  db/        schémas Drizzle et migrations pour SQLite (better-sqlite3) et PostgreSQL (pg)
```

- Comptes et sessions : [Better Auth](https://www.better-auth.com), dont l'interface utilise le client. Seules les routes de la bibliothèque dont l'application a besoin sont ouvertes, par liste d'autorisation. Son fonctionnement par défaut est gardé (limites de requêtes, connexion récente exigée par certaines actions) ; nos règles, pour ce qu'elle ne fait pas (invitations, contrôles supplémentaires), sont dans un plugin.
- Tests : Vitest (règles, API), Playwright (parcours web). Limites entre modules vérifiées par ESLint Nx : `rules` ne dépend de rien.
- Montants en centimes entiers, dates civiles en `AAAA-MM-JJ`, pour éviter erreurs d'arrondi et de fuseau.
- Déploiement : une image Docker, un volume pour SQLite (mode WAL), un `compose.yml`, et `compose.postgresql.yml` pour ajouter PostgreSQL.

## Modèle de données

| Table | Contenu principal |
|---|---|
| `user`, `session`, `account`, `verification` | tables de Better Auth : rôle, compte désactivé, sessions, hash argon2id ou identité OIDC (fournisseur, nommé d'après l'adresse de l'émetteur, et `sub`, couple unique), liens à usage unique hachés |
| `invitation` | jeton haché, libellé, adresse qui a reçu le lien, expiration |
| `instance_setting` | inscriptions libres, inscription par OIDC, captcha |
| `profile` | date de naissance, Alsace-Moselle, CSG (taux plein, réduit ou exonération) |
| `employer` | nom, SIRET facultatif, unique dans un même compte |
| `contract` | regroupe un ou plusieurs cachets (`work_entry`) ; employeur, libellé facultatif, dates, annexe 8 / 10 / enseignement / régime général, statut en attente de signature / signé (« terminé » se déduit : signé et fin dépassée), `paid_on` (jour du paiement du contrat entier, vide = à payer) |
| `work_entry` | contrat, date, base (journée, annexe 10 seulement ; heures), nombre d'heures (obligatoire sauf pour un cachet au forfait de 12 h), répétition oui / non, brut avant abattement |
| `payslip` | contrat, mois de paiement, brut, net imposable, prélèvement à la source |
| `credited_period` | nature (maladie entre deux contrats ou pendant un contrat, maternité, adoption, accident du travail, ALD, formation), premier et dernier jour, heures (formation seulement) |
| `entitlement` | annexe 8 / 10 / régime général, fin de contrat retenue (unique dans un même compte), date anniversaire, allocation journalière et franchises notifiées, jours restants et leur date (régime général seulement) ; plusieurs lignes forment l'historique |
| `benefit_payment` | mois, jours, brut, net imposable |
| `tax_household`, `other_income`, `professional_expense` | par année fiscale |

**Vie privée :** toute donnée métier porte un `user_id`. L'accès passe par des dépôts qui l'exigent en paramètre, et chaque route a un test d'isolation entre deux comptes. L'administrateur gère les comptes sans voir les données dans l'application. En revanche, qui administre le serveur peut techniquement lire la base : à écrire clairement dans le README.

## Règles à implémenter (`libs/rules`)

Source : [guide France Travail](https://www.francetravail.fr/files/live/sites/PE/files/fichiers-en-telechargement/fichiers-en-telechargement---dem/GUIDE-INTERMITTENT.pdf).

**Affiliation**
- 507 h sur les 365 jours qui précèdent la fin de contrat retenue.
- Un cachet est un engagement, pas une unité de temps. Annexe 10 : 12 h s'il est à la journée, ou son nombre d'heures si l'employeur a déclaré des heures (une période attestée en cachets compte toujours 12 h par cachet).
- Annexe 8 : toujours en heures réelles, même quand la rémunération est appelée « cachet ». La saisie demande donc un nombre d'heures.
- Plafonds mensuels : 28 cachets (artistes), 208 h ou 250 h si plusieurs employeurs (techniciens), avec prorata sur les mois partiels.
  - Annexe 10 : cachets et heures d'un même mois partagent le plafond de 28 cachets, soit 336 h.
  - Mois partiel : plafond / 20,8 × jours calendaires couverts. Dès 21 jours, le résultat dépasse le plafond du mois complet. En annexe 8, l'Unédic l'applique ainsi (25 jours → 250 h au lieu de 208 h). En annexe 10, il est limité à 28 cachets, par prudence : les sources ne prévoient pas ce maximum. Le nombre de cachets est arrondi au plus proche, ses exemples ne s'accordant pas tous.
  - Annexes 8 et 10 mêlées : les heures s'additionnent, sous le plafond de l'annexe retenue. Source : [circulaire Unédic 2018-04](https://www.unedic.org/ged/documents/circulars/pdf/PRE-CIRC-Circulaire%202018-04%20du%207%20f%C3%A9vrier%202018.pdf), fiche 1, points 2.1.2 et 2.3.1.
- Un contrat encore en cours à la fin de la période ne compte pas.
- Enseignement : 70 h, 120 h dès 50 ans à la fin de contrat retenue. Le contrat doit être terminé en annexe 8, pas en annexe 10. Formation : 338 h, enseignement compris.
- Maternité, adoption, accident du travail, ALD : 5 h par jour calendaire, comme une maladie qui suspend un contrat. Maladie indemnisée entre contrats : allonge la période, et rend partiels les mois concernés.
  - L'ALD ne compte qu'après une première ouverture de droits, contrôlée avec l'historique. Avant, elle est traitée comme une maladie entre contrats.
  - Ces heures s'ajoutent aux plafonds mensuels, les sources ne disant pas s'ils les concernent.
- Annexe retenue : celle qui totalise le plus d'heures.
- Réadmission : 42 h de plus par tranche de 30 jours au-delà de 365, sans remonter avant la fin de contrat du droit précédent. Le plafond des formations suit : deux tiers des heures exigées (366 h pour 395 jours).
- Rattrapage : signalé entre 338 et 506 h, sous réserve d'ancienneté (5 ouvertures ou 2 535 h en 10 ans). Formations limitées à 226 h.

**Allocation journalière brute = A + B + C** (AJ minimale `m` = 31,96 €)

| | Annexe 8 | Annexe 10 |
|---|---|---|
| A | m × (0,42 × SR jusqu'à 14 400 + 0,05 × reste) / 5000 | m × (0,36 × SR jusqu'à 13 700 + 0,05 × reste) / 5000 |
| B | m × (0,26 × NHT jusqu'à 720 + 0,08 × reste) / 507 | m × (0,26 × NHT jusqu'à 690 + 0,08 × reste) / 507 |
| C | m × 0,40 | m × 0,70 |
| Plancher | 38 € | 44 € |

Puis : allocation nette, délai de 7 jours, franchises congés payés et salaires, jours non indemnisables (jours × 1,4 ou 1,3), plafond de cumul à 118 % du PMSS.

**Impôts**
- Net imposable par employeur, allocations et congés spectacles.
- Comparaison entre abattement de 10 % et frais réels, dont forfaits de 14 % et 5 % selon la profession.
- Impôt estimé : barème, parts, plafonnement du quotient familial, décote, revenus du foyer, moins le prélèvement à la source.
- Hors périmètre : autres réductions et crédits d'impôt, affichés comme non pris en compte.

**Paramètres datés :** un fichier par sujet, avec date d'effet et lien source (AJ minimale, plafond, SMIC, PMSS, barème). Une année sans paramètres publiés utilise les derniers connus et l'affiche.

**À vérifier avant de coder la valeur :**
- ~~plafond de l'allocation 2026~~ : 181,18 €, publié par l'Unédic. C'est 34,4 % du plafond journalier des cotisations (174,80 € en 2024, 184,35 € calculés pour 2027) ;
- cumul des forfaits 14 % / 5 % avec l'abattement de 10 % : sources contradictoires, à trancher avec le BOFiP en vigueur ;
- évolution éventuelle des annexes 8 et 10 au 1er janvier 2027 : aucune nouvelle formule trouvée au 31 décembre 2026. L'avenant du 8 octobre 2026 porte sur les employeurs concernés, à vérifier dans le texte.

## Étapes

Une étape = un lot livrable seul, relu et testé avant de passer au suivant. Les tables sont créées par l'étape qui s'en sert, pas toutes au départ. Chaque étape met à jour le `README.md` dans le même commit.

**Langue :** code, commentaires, tables et messages de commit en anglais ; interface et documentation en français.

**A. Socle**
1. [x] **Workspace** : Nx, pnpm, TypeScript strict, ESLint avec limites entre modules, Vitest. *Fini quand* lint, tests et build passent.
2. [x] **API et base** : Fastify, Drizzle, SQLite, migrations au démarrage, route de santé, cible `serve` lancée par `pnpm serve`. *Fini quand* la base se crée sur un dossier vide.
3. [x] **Interface** : React, Vite, shadcn, navigation, thème clair / sombre, mise en page mobile, cible `serve`. *Fini quand* la page affiche l'état de l'API.
4. [x] **Docker et CI** : image, `compose.yml`, volume, Playwright. *Fini quand* les données survivent à un redémarrage.

**B. Comptes**

5. [x] **Connexion** : création de l'administrateur au premier lancement, sessions révocables, limitation des tentatives, changement de mot de passe. *Fini quand* aucune route métier ne répond sans session.
6. [x] **Invitations** : création, copie, révocation et expiration des liens, inscription par lien. *Fini quand* un lien ne sert qu'une fois.
7. [x] **Écran d'administration** : inscriptions libres oui / non, liste et désactivation des comptes, réinitialisation d'un mot de passe par lien. *Fini quand* le serveur refuse l'accès aux autres comptes.
8. [x] **Connexion OIDC** : bouton de connexion, interrupteur « inscription par OIDC » dans l'écran d'administration, liaison et déliaison depuis le profil. *Fini quand* le parcours passe contre un fournisseur de test lancé par Docker.
9. [x] **Envoi d'e-mails** : configuration SMTP facultative et message d'essai, invitations, confirmation de l'adresse, mot de passe oublié, alerte de changement de mot de passe. *Fini quand* le parcours « mot de passe oublié » passe contre un serveur SMTP de test lancé par Docker, et que l'application fonctionne toujours sans SMTP.
10. [x] **Double authentification et passkeys** : modules de Better Auth, codes de secours, gestion depuis les réglages, réinitialisation par l'administrateur. *Fini quand* un compte protégé ne s'ouvre plus avec le seul mot de passe, et qu'une passkey virtuelle passe dans Playwright.

**C. Saisie des dates**

11. [x] **Profil et employeurs** : profil, création et modification des employeurs, premiers tests d'isolation entre comptes.
12. [x] **Gestion des contrats** : saisie, modification et suppression des contrats et de leurs prestations, liste simple. L'annexe d'un nouveau contrat est préremplie avec celle du dernier contrat saisi. *Fini quand* une date se saisit depuis un téléphone.
13. [x] **Filtre de la liste des contrats** : par employeur, libellé (même partiel), période, annexe et statut. Ajoute le libellé facultatif des contrats.
14. [x] **Suppression d'un employeur** : possible seulement si aucun contrat ne l'utilise. *Fini quand* le serveur refuse de supprimer un employeur utilisé.
15. [x] **Saisie rapide** : plusieurs dates d'un coup, duplication d'une date.
16. [x] **Suivi des paiements** : payé le / à payer, marquage groupé, impayés et total dû par employeur.
16 bis. Choix de la base de données, SQLite par défaut ou PostgreSQL, avant que d'autres tables ne s'ajoutent :
    - [x] **A. Accès asynchrone** : dépôts, routes et transactions asynchrones, toujours sur SQLite, sans changement visible. *Fini quand* une transaction n'est pas mêlée aux requêtes simultanées.
    - [x] **B. PostgreSQL** : variable `DATABASE_URL` facultative, second schéma Drizzle et ses migrations, transactions exécutées l'une après l'autre comme avec SQLite, `compose.postgresql.yml`. Pas de transfert des données d'une base à l'autre. *Fini quand* les tests de l'API et de bout en bout passent sur les deux bases dans la CI, et qu'un test vérifie que les deux schémas concordent.
17. [x] **Calendrier** : vues mois et année, dates passées et à venir, création par clic.
18. [x] **Export des cachets** : intervalle de dates, filtres, puis CSV.
18 bis. [x] **Import de contrats** : tableau collé depuis un tableur ou fichier CSV, une ligne par date, avec les colonnes de l'export. Aperçu des contrats reconstitués avant l'enregistrement : erreurs par ligne, employeurs inconnus à créer ou à associer, contrats peut-être déjà saisis décochés. *Fini quand* un fichier exporté se réimporte.

**D. 507 heures**

19. [x] **Moteur de base** : fenêtre de 365 jours, cachets, plafonds mensuels, prorata. *Fini quand* les cas limites passent.
20. [x] **Heures particulières** : enseignement, formation, maternité, maladie, accident du travail, ALD ; saisie de ces périodes.
21. [x] **Droits et date anniversaire** : saisie du droit en cours, historique, réadmission allongée, rattrapage.
22. [x] **Tableau de bord** : heures faites, prévues, manquantes, repère de la date anniversaire dans le calendrier. Le détail par mois explique le prorata dès qu'un plafond est réduit : pourquoi le mois est partiel, combien de jours sont couverts, le calcul et les heures écartées (ex. « La période s'arrête le 10 novembre : 10 jours couverts, donc 13 cachets au plus au lieu de 28 »). Mention visible à côté du résultat : calcul à titre indicatif, non validé par les services de France Travail. **→ Première version utile, à essayer avec vos vraies données.**
23. [x] **Annexe de la prochaine année** : répartition des heures, annexe selon dates faites et selon dates prévues.

**E. Allocation**

24. [x] **Allocation journalière** : paramètres datés, salaire de référence, A / B / C, plancher, plafond, brut et net. *Fini quand* les exemples 6 et 7 passent.
25. [x] **Franchises et délai** : franchises notifiées ajoutées à `entitlement`, congés payés, salaires, 7 jours d'attente. *Fini quand* les exemples 10 et 11 passent.
26. [x] **Projection mensuelle** : jours indemnisables, seuil, plafond de cumul. *Fini quand* l'exemple 12 passe.
26 bis. [x] **Droit d'option** : droit au chômage du régime général (annexe `general`, jours restants à une date, fin de droits estimée selon les salaires, rappel quand les jours restants datent de plus d'un mois, allocation estimée de chaque mois), premier jour où demander le droit d'option. 507 h depuis la fin de contrat du droit au chômage, et une allocation de 20 € au plus ou un nouveau droit supérieur d'au moins 30 % au reste à toucher. Source : [France Travail](https://www.francetravail.fr/spectacle/spectacle--intermittents/spectacle-droit-d-option.html).
27. [ ] **Simulation** : « et si j'ajoute ces cachets ? », sans modifier les données réelles.

**F. Impôts**

28. [ ] **Bulletins et allocations perçues** : net imposable, prélèvement à la source, congés spectacles.
29. [ ] **Récapitulatif annuel** : totaux par employeur et par nature, selon la date de paiement, bulletins manquants signalés, export CSV et PDF.
30. [ ] **Frais professionnels** : saisie des frais, forfaits, comparaison 10 % / frais réels.
31. [ ] **Estimation de l'impôt** : foyer, barème, décote, quotient familial, reste à payer. *Fini quand* les résultats concordent avec le simulateur officiel.

**G. Hors ligne et applications**

31 bis. [x] **Application installable (PWA)** : manifeste, icônes, « Installer l'application » dans le menu utilisateur, sur téléphone et tablette seulement, page affichée quand le serveur est injoignable. Aucune donnée n'est gardée sur l'appareil : c'est l'étape 32.
31 ter. [x] **Assistant de première connexion** : situation, droit, contrats, puis absences et formations, avec la jauge qui se remplit. Chaque étape est enregistrée aussitôt, et l'accueil propose de reprendre la saisie.
31 quater. [x] **Mesure d'audience facultative** : pages ouvertes envoyées à Matomo si l'instance le configure, sans cookie, sans script extérieur et sans donnée saisie, avec un refus possible dans les mentions légales.
32. [ ] **Consultation hors ligne** : cache local effacé à la déconnexion, date de dernière mise à jour affichée, saisie désactivée.
33. [ ] **Préparation native** : choix de l'adresse du serveur, connexion par jeton, OIDC via le navigateur du système et retour vers l'app, stockage sécurisé, cache chiffré. Pour les jetons, activer `requireSignature: true` dans le module `bearer` de Better Auth : par défaut, il accepte un jeton sans signature, tel qu'il est écrit dans la base.
34. [ ] **Android** : Capacitor, APK signé, essai sur un appareil réel. Le bouton retour ferme d'abord la boîte de dialogue ouverte.
35. [ ] **Desktop** : Tauri, Linux d'abord, puis Windows et macOS via la CI.
36. [ ] **iOS** : Capacitor. Exige un Mac et un compte Apple Developer ; peut être reportée sans bloquer la suite.

**H. Publication**

37. [ ] **Données personnelles** : export complet de ses données. La suppression de son compte est faite.
38. [x] **Sauvegarde** : sauvegarde et restauration de SQLite, de PostgreSQL et de la clé `auth-secret`, essayées sur une base réelle.
39. [x] **Documentation** : installation, mise à jour, HTTPS derrière un proxy, configuration OIDC (exemples Authentik, Authelia, Keycloak), configuration SMTP, limites de confidentialité, sections « A faire » et « IA disclosure » du README.

Ordre : A → B → C → D, puis E et F sont indépendants l'un de l'autre. G peut commencer dès l'étape 22, et l'étape 38 est à avancer si vous utilisez l'application pour de vrai dès ce moment.

Les formulaires d'ajout et de modification s'ouvrent dans un tiroir (« drawer » de shadcn) par-dessus la page, pas dans une nouvelle page, sauf celui d'un contrat, qui a sa propre page. Les composants shadcn sont ceux basés sur Base UI, pas sur Radix.

L'interface explique les règles et les limites là où elles s'appliquent (plafonds, conditions, exceptions), à côté du champ ou du résultat, avec les valeurs de `libs/rules`.

L'interface rappelle partout où un résultat est affiché que le calcul est donné à titre indicatif, qu'il n'est pas validé par les services de France Travail (ni par l'administration fiscale pour les impôts), et que seuls France Travail et l'administration fiscale font foi. Chaque calcul montre son détail.

## A faire plus tard

- Export des utilisateurs (emails)
- Interdire la connexion par mot de passe
- Envoyer des emails au contenu HTML
- Séparer la page d'administration en plusieurs pages
- Ajouter la possibilité de traduire l'interface
- Proposer l'utilisation d'un service communautaire pour proposer des traductions
- Permettre de changer le rôle d'un membre depuis la page d'administration (member -> admin, admin -> member)
- Pagination ou liste infinie sur les listes (employeurs, contrats, utilisateurs, ...)
- Filtre de la liste des utilisateurs
- Ajouter un dashboard pour afficher l'évolution du montant des cachets
- Ajouter un dashboard pour afficher les délais de paiements moyens par employeur, le nombre de cachet en retard
- Ajouter un avertissement si les artistes dépassent 28 cachets par mois, et les techniciens 208h
- Estimer et afficher le coût employeur estimé après saisie du brut, ainsi que le net
- Ajouter des écrans de configuration lors du premier accès (identifiants bdd, smtp, compte administrateur)
- Ajouter la possibilité de créer une absence ou une formation depuis le calendrier au même titre qu'un contrat
- Ajouter un champ facultatif "Spectacle et rôle" au contrat pour limiter la saisie
- Ajouter un champ facultatif "adresse" pour afficher une carte avec les lieux où on a joué
- Exporter les dates saisies dans un fichier calendrier interpretable par les logiciels. Activer le libellé de la date et du lieu ou non pour limiter le partage d'infos
- Activer ou désactiver des fonctionnalités : chamsp facultatifs dans les contrats (lieu, spectacle, ...), calendriers, ... Configurable dans le profil utilisateur ou dans l'administration en fonction du niveau voulu
- Permettre l'ajout d'indisponibilités. Evènements qui bloque le calendrier sur des dates, mais ne sont liées à aucun contrat, uniquement pour compléter le calendrier partagé.
- Ajouter un écran pour aider à la saisie de l'actualisation

## Fichiers clés à créer

- `libs/rules/src/{eligibility,allowance,compensation,taxes}/` et `libs/rules/src/parameters/`
- `libs/db/src/schema.ts`, `libs/schemas/src/`
- `apps/api/src/{auth,routes,repositories}/`
- `apps/web/src/{pages,components}/`
- `Dockerfile`, `compose.yml`, `.github/workflows/ci.yml` (à adapter si le dépôt n'est pas sur GitHub)

## Vérification

- **Règles**, contre les exemples du guide officiel :
  - ex. 6 : 800 h et 18 000 €, annexe 8 → 64,78 € ;
  - ex. 7 : 8 000 € et 120 jours de maternité → salaire de référence 11 918,36 € ;
  - ex. 10 : 176 jours → 18 jours de franchise congés payés ;
  - ex. 11 : 32 jours sur 6 mois → 6 jours pendant 5 mois, puis 2 ;
  - ex. 12 : paramètres d'avril 2024 → 559,52 €, soit 4 jours ;
  - ex. 14 : 38 cachets → 456 h, rattrapage signalé.
- **Cas limites** : 506 / 507 h, 28 / 29 cachets, mois partiel, année bissextile, contrat à cheval sur la date anniversaire, égalité entre annexes.
- **Impôts** : comparaison de plusieurs foyers avec le simulateur officiel impots.gouv.fr.
- **API** : isolation entre deux comptes sur chaque route, invitation expirée, révoquée ou déjà utilisée ; inscription refusée par le serveur quand les inscriptions libres sont fermées ; écran d'administration interdit aux autres comptes.
- **OIDC** : `state`, `nonce` ou signature invalides refusés ; même e-mail qu'un compte local → aucune liaison automatique ; inscription par OIDC désactivée → personne inconnue refusée, invitation valide acceptée, compte déjà lié toujours admis ; activée → compte créé, même si les inscriptions libres sont fermées ; compte désactivé refusé ; accès de secours de l'administrateur.
- **Double authentification** : code déjà utilisé, périmé ou essayé trop souvent refusé ; aucune session ouverte avant le code ; code de secours utilisable une seule fois.
- **E-mails** : même réponse pour une adresse connue, inconnue ou non confirmée ; liens construits avec l'adresse publique configurée, même si l'en-tête `Host` est falsifié ; serveur SMTP en panne signalé sans bloquer l'application ; ni jeton ni mot de passe SMTP dans les journaux.
- **Dates et export** : bornes de l'intervalle incluses, totaux exacts, aucune donnée d'un autre compte ; annexe prévue qui change quand les dates à venir inversent la majorité.
- **Bout en bout** (Playwright) : installation → invitation → saisie de 43 cachets → 516 h et annexe 10 affichées → calendrier → marquage payé → export → estimation → récapitulatif fiscal.
- **Réel** : `docker compose up` sur un volume vide, redémarrage sans perte, restauration d'une sauvegarde, test sur Android et Linux. Idéalement, comparaison avec une de vos notifications France Travail.
