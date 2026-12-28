<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
  <img src="docs/images/logo-light.svg" alt="Logo de Suivre mon intermittence" width="120">
</picture>

# Suivre mon intermittence

## Description

Suivre mon intermittence est une application web « self-hosted » (hébergée soi-même) pour les intermittents du spectacle. Elle sert à suivre ses cachets et à savoir combien d'heures il reste à trouver avant sa date anniversaire.

Elle permet de :

- compter ses heures faites, prévues et manquantes sur les 507 exigées, avec le détail du calcul et l'annexe (8 ou 10) du prochain droit ;
- saisir ses contrats, ses employeurs, ses absences, ses formations et ses droits ;
- suivre les paiements et ce que chaque employeur doit encore ;
- voir ses dates dans un calendrier et les exporter.

Elle est multi-utilisateur : on peut la partager avec d'autres intermittents, et chacun ne voit que ses propres données. L'[administrateur du serveur](#confidentialité) peut toutefois y accéder techniquement.

**Les calculs sont donnés à titre indicatif :** ils ne sont pas validés par les services de France Travail, qui seul fait foi.

Le [site de présentation](https://vtabary.github.io/suivre-mon-intermittence/) la décrit pour les personnes qui veulent se renseigner avant de l'installer.

### Aperçu

Les noms et les montants des captures sont fictifs.

![Page d'accueil : 372 heures faites, 84 prévues et 51 manquantes avant la date anniversaire](docs/images/accueil-desktop.png)

| Contrats | Calendrier |
|---|---|
| ![Liste des contrats, séparés par année, avec leur état et celui du paiement](docs/images/contrats-desktop.png) | ![Calendrier du mois avec les dates de chaque contrat](docs/images/calendrier-desktop.png) |

L'interface s'adapte au téléphone :

<img src="docs/images/accueil-mobile.png" alt="Page d'accueil sur un téléphone, avec le menu en bas de l'écran" width="280">

### Ce qui est prévu

Ces fonctionnalités ne sont **pas encore disponibles** :

- le calcul de l'allocation ;
- la préparation de la déclaration d'impôts ;
- la consultation hors ligne ;
- les applications Android, iOS et desktop.

Le détail et l'avancement sont dans le [plan du projet](docs/plan.md), et les changements dans le [journal](CHANGELOG.md).

## Installation

L'application s'installe avec [Docker](https://docs.docker.com/engine/install/) et son module Compose.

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
| `SMI_PUBLIC_URL` | aucun | adresse à laquelle on ouvre l'application, par exemple `https://smi.example.org`, sans chemin ; obligatoire avec OIDC, SMTP et les [passkeys](#double-authentification-et-passkeys) |
| `SMI_DATABASE_URL`, `SMI_POSTGRES_PASSWORD` | aucun | utilisation de PostgreSQL à la place de SQLite (voir [plus bas](#choisir-la-base-de-données)) |
| `SMI_OIDC_…` | aucun | connexion avec un fournisseur d'identité (voir [plus bas](#se-connecter-avec-un-fournisseur-didentité-oidc)) |
| `SMI_SMTP_…` | aucun | envoi d'e-mails (voir [plus bas](#envoyer-des-e-mails-smtp)) |
| `LOG_LEVEL` | `info` | détail des journaux, visibles avec `docker compose logs` |

La base de données SQLite est dans le volume Docker `suivre-mon-intermittence_data`, avec le fichier `auth-secret`, créé au premier lancement : cette clé signe les cookies de connexion et chiffre les secrets de la double authentification. Ne pas la communiquer, et **la sauvegarder avec la base**. Si elle est perdue, une autre est créée : tout le monde doit se reconnecter, et les codes de double authentification, y compris ceux de secours, ne fonctionnent plus. L'administrateur peut alors la réinitialiser pour les autres comptes, mais pas pour le sien, qui ne s'ouvrirait plus qu'avec une passkey ou le fournisseur d'identité.

Le volume est conservé quand le conteneur est arrêté, supprimé ou mis à jour. **`docker compose down --volumes` l'efface définitivement.**

### Choisir la base de données

Par défaut, les données sont dans un fichier SQLite : il n'y a rien à installer ni à régler, et cela suffit largement pour quelques dizaines de personnes. PostgreSQL est proposé à ceux qui préfèrent ce serveur, ou qui en ont déjà un avec ses sauvegardes.

**Choisir avant de créer le premier compte :** les données ne sont pas transférées d'une base à l'autre. Changer ce réglage ouvre une application vide, sans effacer l'ancienne base.

Dans le fichier `.env`, choisir l'une de ces possibilités, puis relancer `docker compose up --build --detach` :

- **Installer PostgreSQL avec l'application :**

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

Avec PostgreSQL, le volume `suivre-mon-intermittence_data` reste nécessaire : il contient la clé `auth-secret`, à sauvegarder avec la base. L'application est testée avec PostgreSQL 18.

### Derrière un proxy HTTPS

Indiquer dans `SMI_TRUSTED_PROXIES` l'adresse du proxy telle que le conteneur la voit : IP ou plage CIDR, séparées par des virgules, par exemple `172.18.0.1`. Le proxy doit transmettre `X-Forwarded-For` et `X-Forwarded-Proto`.

Sans ce réglage, le cookie de connexion n'est pas réservé au HTTPS, et les tentatives de connexion et d'inscription de tous les visiteurs sont comptées ensemble. Ne pas y mettre d'adresses autres que celles du proxy : elles pourraient contourner cette limite.

### Inviter d'autres personnes

La page « Administration », visible du seul administrateur, crée des liens d'invitation, à transmettre soi-même. Si l'[envoi d'e-mails](#envoyer-des-e-mails-smtp) est configuré, on peut aussi indiquer une adresse : le lien y est envoyé, en plus d'être affiché.

- Un lien permet de créer un seul compte, dans les 7 jours. Il peut être révoqué avant d'avoir servi.
- Il n'est affiché qu'à sa création, car seule son empreinte est enregistrée. S'il est perdu, le révoquer et en créer un autre.
- Toute personne qui a le lien peut s'en servir : le transmettre par un moyen privé.
- Le lien affiché reprend l'adresse ouverte dans le navigateur de l'administrateur. Le créer depuis une adresse que l'invité peut joindre, et non depuis `127.0.0.1`.

### Ouvrir les inscriptions

Dans la page « Administration », l'interrupteur « Inscriptions libres » permet à toute personne qui peut ouvrir l'application de créer un compte, sans invitation. Il est désactivé par défaut. Le désactiver ne change rien aux comptes existants ni aux invitations en attente.

### Gérer les comptes

La page « Administration » affiche l'état du serveur et de sa base de données, liste les comptes et permet de :

- **désactiver un compte** : il est aussitôt déconnecté de tous ses appareils et ne peut plus se connecter. Ses données sont conservées, et il peut être réactivé ;
- **réinitialiser une double authentification**, si la personne a perdu son appareil : l'application d'authentification, les codes de secours et les passkeys du compte sont supprimés, et tous ses appareils déconnectés. Son mot de passe suffit alors pour se connecter ;
- **réinitialiser un mot de passe** : l'application crée un lien à transmettre soi-même, par un moyen privé. Il ne sert qu'une fois, dans les 24 heures, et n'est affiché qu'à sa création. En créer un autre annule le précédent. L'ancien mot de passe reste valable tant que le lien n'a pas servi ; ensuite, les autres appareils du compte sont déconnectés. La double authentification reste demandée.

Les deux réinitialisations sont dans le menu ⋮ du compte. Ces actions sont impossibles sur le compte administrateur. L'administrateur ne voit pas les données des autres comptes dans l'application, mais il pourrait utiliser lui-même un lien de réinitialisation, après avoir réinitialisé la double authentification, pour entrer dans un compte : la personne le remarquerait, car son mot de passe ne fonctionnerait plus.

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

- La double authentification de l'application n'est pas demandée après une connexion avec le fournisseur : c'est à lui de l'exiger.
- La connexion par mot de passe reste toujours disponible, par exemple si le fournisseur est en panne.
- Un compte sans mot de passe ne peut pas être délié. Pour en obtenir un, demander un lien de réinitialisation à l'administrateur.
- Un compte lié est reconnu par l'adresse du fournisseur et l'identifiant qu'il attribue. Changer `SMI_OIDC_ISSUER` rompt donc tous les liens.
- Désactiver quelqu'un chez le fournisseur ne ferme pas ses sessions dans l'application : désactiver aussi son compte dans la page « Administration ». De même, se déconnecter de l'application ne déconnecte pas du fournisseur.
- Les jetons du fournisseur ne sont pas conservés.

### Envoyer des e-mails (SMTP)

Facultatif : sans ces réglages, tout fonctionne avec des liens à transmettre soi-même. Dans le fichier `.env`, renseigner `SMI_PUBLIC_URL` et ces variables, puis relancer `docker compose up --detach` :

| Variable | Défaut | Effet |
|---|---|---|
| `SMI_SMTP_HOST` | aucun | nom du serveur d'envoi ; obligatoire |
| `SMI_SMTP_FROM` | aucun | adresse de l'expéditeur, que le serveur doit accepter ; obligatoire |
| `SMI_SMTP_USER`, `SMI_SMTP_PASSWORD` | aucun | identifiant et mot de passe ; à omettre tous les deux si le serveur n'en demande pas |
| `SMI_SMTP_SECURITY` | `starttls` | chiffrement : `starttls` (exigé après la connexion), `tls` (dès le début) ou `none` |
| `SMI_SMTP_PORT` | selon le chiffrement | `587` pour `starttls`, `465` pour `tls`, `25` pour `none` |

Avec `none`, les messages, leurs liens et le mot de passe circulent en clair : à réserver à un serveur situé sur la même machine ou sur un réseau de confiance.

La page « Administration » affiche ces réglages, sauf le mot de passe, et permet de s'envoyer un message d'essai. En cas d'échec, la raison est dans les journaux (`docker compose logs`).

L'application envoie alors :

- **les invitations** pour lesquelles une adresse est indiquée ;
- **un lien de confirmation** à la création d'un compte. Il est valable 24 heures et ne fonctionne qu'une fois connecté à ce compte : la personne qui recevrait le lien par erreur ne peut rien en faire. Un autre lien peut être demandé depuis l'accueil ou les réglages. S'inscrire avec l'adresse qui a reçu l'invitation vaut confirmation, de même qu'une adresse que le fournisseur d'identité déclare vérifiée ;
- **un lien « Mot de passe oublié ? »**, demandé depuis l'écran de connexion. Il est valable une heure et ne sert qu'une fois ;
- **une alerte** quand le mot de passe est changé ou réinitialisé.

Les deux derniers ne partent que vers une adresse confirmée. L'écran « Mot de passe oublié » répond la même chose que le compte existe ou non. Un compte reçoit au plus 3 liens par heure.

**À faire après la configuration :** les comptes déjà créés, dont celui de l'administrateur, doivent demander leur lien de confirmation depuis l'accueil. C'est le seul moyen pour l'administrateur de retrouver son accès s'il oublie son mot de passe.

Les liens envoyés commencent toujours par `SMI_PUBLIC_URL`, quelle que soit l'adresse par laquelle la demande est arrivée.

### Double authentification et passkeys

Facultatives, elles s'activent par chacun dans ses réglages. La double authentification demande de saisir de nouveau son mot de passe ; l'ajout d'une passkey, de s'être connecté depuis moins de 24 heures.

**Double authentification :** après le mot de passe, l'application demande un code à 6 chiffres, affiché par une application d'authentification (Aegis, Ente Auth, 2FAS, un gestionnaire de mots de passe…).

- Dix codes de secours sont affichés une seule fois, à l'activation. Chacun remplace une fois le code de l'application. Les garder ailleurs que sur le téléphone ; les réglages indiquent combien il en reste et permettent de les remplacer.
- Un code ne sert qu'une fois. Après 5 codes faux, il faut saisir de nouveau le mot de passe ; après 10, les codes du compte sont refusés pendant 15 minutes.
- L'heure du serveur et celle du téléphone doivent être justes, à 30 secondes près.
- **L'administrateur dépend de ses codes de secours :** personne ne peut réinitialiser sa double authentification.

**Passkeys :** elles connectent sans mot de passe ni code, avec l'empreinte, le visage ou le code de l'appareil, ou avec une clé de sécurité. Le mot de passe reste utilisable à côté ; une passkey n'active donc pas la double authentification.

- Elles exigent `SMI_PUBLIC_URL`, avec une adresse en HTTPS et un nom de domaine, ou `http://localhost:3000` sur la machine elle-même. Sinon, ou si l'on ouvre l'application par une autre adresse, elles ne sont pas proposées.
- Elles sont attachées à ce nom de domaine : en changer les rend inutilisables.
- Changer de mot de passe ne supprime pas les passkeys. En cas de doute, vérifier leur liste dans les réglages.

### Comptes et connexion

- Un compte est identifié par une adresse e-mail. Elle sert à se connecter et, si l'[envoi d'e-mails](#envoyer-des-e-mails-smtp) est configuré, à recevoir les messages décrits plus haut.
- Le mot de passe compte au moins 12 caractères. Seule son empreinte (Argon2id) est enregistrée.
- Une copie de la base de données seule ne permet pas de se connecter à la place de quelqu'un ; avec le fichier `auth-secret`, si, même avec la double authentification. Protéger les deux.
- Un appareil reste connecté tant qu'il est utilisé au moins une fois tous les 30 jours.
- Une même adresse IP peut faire 3 tentatives de connexion de suite, puis doit attendre 10 secondes. Les autres demandes sensibles (inscription, codes, liens envoyés par e-mail) ont une limite semblable, de 60 secondes au plus. Une personne qui dispose de beaucoup d'adresses n'est pas arrêtée par cette limite : la longueur du mot de passe reste la vraie protection.
- Les réglages permettent de changer le mot de passe, ce qui déconnecte les autres appareils, et de déconnecter les appareils un par un ou tous à la fois. Au-delà de 24 heures après la connexion, il faut se reconnecter pour voir la liste des appareils ou délier son compte du fournisseur d'identité.

En cas de mot de passe oublié, utiliser « Mot de passe oublié ? » sur l'écran de connexion si l'envoi d'e-mails est configuré et l'adresse confirmée. Sinon, demander un lien de réinitialisation à l'administrateur. Sans envoi d'e-mails, il n'existe pas de moyen de récupérer le mot de passe de l'administrateur lui-même.

### Tableau de bord

**L'accueil** montre où en sont les heures du prochain droit : faites, prévues et manquantes sur les 507 h exigées, avec le détail du calcul mois par mois. **Ce calcul est donné à titre indicatif, il n'est pas validé par les services de France Travail**, qui seuls font foi.

- « Faites » réunit les jours passés, « Prévues » aujourd'hui et les jours à venir, y compris les contrats en attente de signature. « Manquantes » est ce qu'il restera à trouver une fois les dates prévues faites.
- Les heures sont comptées à la date anniversaire du dernier [droit](#droits) saisi, ou plus tard si un contrat est en cours ce jour-là. Un contrat qui se termine après cet examen n'est pas compté.
- Sans droit saisi, ou une fois la date anniversaire passée, elles sont comptées à ce jour si elles suffisent, sinon après le dernier contrat prévu. Si aucun des deux ne suffit, l'application garde le calcul qui retient le plus d'heures.
- « Détail du calcul », à déplier, indique la période de recherche et ce qui l'allonge ou la raccourcit. Quand le plafond d'un mois change parce que la période n'en couvre qu'une partie, il en donne la raison, les jours couverts, le calcul et les heures écartées.
- « Télécharger en image (PNG) », dans le menu ⋮ de la carte, enregistre la jauge, les trois chiffres, la date du jour, la date anniversaire et la mention « à titre indicatif », aux couleurs du thème affiché. L'image est créée par le navigateur, sans rien envoyer.
- « Annexe de la prochaine année » donne l'annexe du prochain droit et la répartition des heures, par exemple « Annexe 10 : 320 h, annexe 8 : 210 h ». Si les dates prévues changent l'annexe, les deux résultats s'affichent : selon les dates faites, puis avec les dates prévues. Le résultat est « provisoire » tant que les dates faites n'atteignent pas les heures exigées.
- L'annexe retenue est celle qui compte le plus d'heures, chacune avec ses propres plafonds mensuels. L'enseignement, les formations et les absences ne la changent pas. À égalité, la règle ne dit pas laquelle retenir : l'application le signale sans trancher.
- La clause de rattrapage est signalée de 338 à 506 h. L'ancienneté qu'elle exige reste à vérifier.

### Ajouter et modifier

Employeurs, contrats, absences, formations et droits se saisissent dans un tiroir, qui s'ouvre par-dessus la liste ou le calendrier. « Annuler », la croix, la touche Échap et le retour en arrière le ferment sans enregistrer ; sur un téléphone, on peut aussi faire glisser sa poignée vers le bas. Un clic à côté ne le ferme pas, pour ne pas perdre la saisie.

### Profil et employeurs

**Le profil**, dans les réglages, réunit ce dont les calculs auront besoin : date de naissance, CSG et régime local d'Alsace-Moselle. Tout peut être changé ensuite. Sans indication, l'application retient le taux plein de CSG et le régime général.

Le taux de CSG retenu sur l'allocation dépend du revenu fiscal de référence et du nombre de parts du foyer. L'application ne le déduit pas : c'est à chacun de le choisir, et de le vérifier chaque année, car les [seuils](https://www.service-public.gouv.fr/particuliers/vosdroits/F2971) changent. Pour 2026, ils s'appliquent à l'avis d'impôt reçu en 2025 :

| CSG | Revenu fiscal de référence, pour une part |
|---|---|
| Exonération | jusqu'à 13 048 € |
| Taux réduit (3,8 %) | de 13 049 € à 17 057 € |
| Taux plein (6,2 %) | au-delà |

**La page « Employeurs »** permet de les ajouter, de les modifier et de les supprimer. Le SIRET est facultatif, car un particulier n'en a pas. S'il est indiqué, sa clé est vérifiée, et deux employeurs d'un même compte ne peuvent pas avoir le même.

La liste indique le nombre de contrats de chaque employeur, avec un lien vers la liste des contrats filtrée sur celui-ci. Un employeur ne peut être supprimé que si aucun contrat ne l'utilise : supprimer d'abord ses contrats, ou changer leur employeur.

### Contrats et dates

**La page « Contrats »** liste les contrats, du plus récent au plus ancien et séparés par année civile, selon leur début, et permet de les ajouter, de les modifier et de les supprimer. L'employeur doit d'abord être ajouté dans la page « Employeurs ».

- Un contrat a un employeur, un libellé facultatif (par exemple le titre du spectacle), une annexe (10, 8, enseignement ou régime général), un statut (en attente de signature ou signé), un début et une fin. Un contrat signé s'affiche « Terminé » dès le lendemain de sa fin : ce statut ne se choisit pas. L'annexe proposée est celle du dernier contrat saisi, ou l'annexe 10 la première fois.
- Il réunit une ou plusieurs dates, comprises entre son début et sa fin. Pour un contrat d'un jour, il suffit d'indiquer le début : la fin et la date le suivent.
- Une date se tape sous la forme `jj/mm/aaaa`, sans avoir à écrire les barres, ou se choisit dans le calendrier du champ.
- **Pour saisir plusieurs dates d'un coup**, remplir la première, puis « Dupliquer » : chaque jour choisi dans le calendrier devient une date avec les mêmes informations, que l'on peut ensuite modifier. Le calendrier se limite aux jours du contrat. Si son début et sa fin sont encore vides, ils sont déduits des jours choisis.
- En annexe 10, une date est soit un cachet, compté pour un forfait de 12 h, soit un nombre d'heures, par exemple pour une répétition. Pour deux cachets le même jour, ajouter deux fois la date, ou la dupliquer sur le même jour.
- En annexe 8, et dans les autres cas, une date se compte toujours en heures.
- Des heures peuvent couvrir plusieurs jours : la date est alors le premier.
- Les heures s'écrivent avec deux décimales au plus : 7,5 pour 7 h 30.
- Le brut, avant l'abattement pour frais professionnels, est facultatif. La liste indique « brut à compléter » tant qu'il manque pour une date.

**Le filtre**, à déplier au-dessus de la liste, combine l'employeur, le libellé, l'annexe, le statut et une période, bornes incluses. Une partie du libellé suffit, sans tenir compte des majuscules ni des accents. Un contrat est gardé dès qu'un de ses jours, du début à la fin, tombe dans la période. Le filtre fait partie de l'adresse de la page : il reste en place après la modification d'un contrat, et peut se garder en favori.

Supprimer un contrat supprime aussi ses dates, définitivement. Comme pour un employeur ou une passkey, une boîte de dialogue demande de confirmer.

### Absences et formations

**« Absences et formations »**, sous « Contrats » dans le menu, enregistre les périodes qui comptent dans la recherche des 507 h sans être du travail. Elles sont prises en compte dans le [tableau de bord](#tableau-de-bord).

| Nature | Effet |
|---|---|
| Maladie entre deux contrats, congé paternité compris | aucune heure, mais les 365 jours de recherche sont allongés d'autant |
| Maladie pendant un contrat d'annexe 8 ou 10 | 5 h par jour d'arrêt |
| Maternité, adoption, accident du travail | 5 h par jour |
| Affection de longue durée (ALD) | 5 h par jour, à condition d'avoir déjà ouvert des droits en annexe 8 ou 10 |
| Formation non rémunérée par l'assurance chômage | ses heures, dans la limite de 338 h avec l'enseignement |

- Les périodes d'absence doivent être indemnisées par la sécurité sociale, ou par Audiens pour certains congés maternité. L'application ne vérifie pas cette condition.
- Une ALD ne compte pour 5 h par jour que si un droit est saisi dans la page [« Droits »](#droits). Sinon, elle est traitée comme une maladie entre deux contrats.
- Tous les jours comptent, week-ends compris. Un jour présent dans deux absences ne compte qu'une fois.
- Si un arrêt maladie commence pendant un contrat et se poursuit après, saisir deux périodes.
- **L'enseignement** se saisit comme un contrat, avec l'annexe « Enseignement ». Il compte pour 70 h au plus, ou 120 h dès 50 ans, si l'établissement est agréé et l'enseignement lié à son métier. L'âge vient de la date de naissance du profil ; sans elle, la limite est de 70 h.
- Un projet de transition professionnelle (PTP), qui compte sans cette limite de 338 h, n'est pas géré.

### Droits

**« Droits »**, sous « Contrats » dans le menu, enregistre les droits ouverts en annexe 8 ou 10, tels que France Travail les a notifiés. Le plus récent donne la date anniversaire du [tableau de bord](#tableau-de-bord).

- Un droit a une annexe, la fin du contrat retenu pour l'ouvrir, une date anniversaire et, si on le souhaite, une allocation journalière brute.
- La date anniversaire est le dernier jour du droit. L'application la calcule, un an après la fin de contrat. « Modifier » permet d'en indiquer une autre si la notification diffère, par exemple après une clause de rattrapage.
- Le droit « En cours » est le plus récent, jusqu'à sa date anniversaire comprise. Les autres forment l'historique.
- **Saisir au moins le dernier droit :** ses heures ne peuvent pas en ouvrir un autre, et sans lui la recherche des 507 h serait faussée. Ceux des dix dernières années sont utiles aussi, car cinq ouvertures donnent l'ancienneté exigée par la clause de rattrapage.

### Paiements

**« Paiements »**, sous « Contrats » dans le menu, montre ce que chaque employeur doit encore payer pour les contrats passés, et l'état de chaque date : « À payer » ou « Payée le … ».

- Pour enregistrer un paiement, cocher une ou plusieurs dates, même de contrats différents, indiquer le jour du paiement, puis « Marquer comme payées ». En cas d'erreur, afficher les dates payées, les cocher, puis « Remettre à payer ».
- Une date peut être payée avant d'être travaillée. Le jour du paiement, lui, ne peut pas être dans le futur.
- « Reste à payer » affiche le nombre de cachets et d'heures impayés, avec leur montant total. Le déplier donne la part de chaque employeur.
- La liste montre d'abord les impayés des contrats passés. Le filtre donne aussi ceux des contrats en cours ou à venir, les dates payées, ou toutes, et permet de choisir un employeur.
- Les totaux sont bruts, donc plus élevés que la somme versée. Les dates dont le brut manque sont comptées à part.
- Modifier un contrat garde ses paiements.

Dans la liste des contrats, « Payé » (en vert) signale que toutes les dates le sont. Sinon, « À payer » est en gris jusqu'au dernier jour du contrat, puis en rouge.

### Calendrier

**La page « Calendrier »** montre les dates d'un mois ou d'une année entière. Le mois ou l'année affichés font partie de l'adresse de la page.

- Cliquer sur un jour vide ouvre un nouveau contrat à cette date. Cliquer sur un jour occupé montre ses contrats, à modifier, et permet d'en ajouter un autre. Dans les deux cas, on revient ensuite au même mois du calendrier.
- Chaque date porte son annexe, un symbole pour son paiement et, sur un grand écran, son employeur. Elle est colorée une fois passée, et en pointillés jusque-là, le jour même compris. Une légende rappelle ces repères sous le mois.
- Les autres jours d'un contrat, sans date saisie, sont grisés : par exemple quand des heures couvrent plusieurs jours.
- Les absences sont en jaune orangé et les formations en bleu-vert, sur chacun de leurs jours. Cliquer sur l'un d'eux permet de modifier la période.
- Un drapeau marque la date anniversaire du dernier droit saisi. La vue « Année » l'entoure et l'écrit sous le mois.
- Dans la vue « Année », un point rouge signale une date d'un contrat passé qui reste à payer. Cliquer sur un mois l'ouvre.
- Les totaux séparent les dates passées des autres. Ils additionnent ce qui a été saisi, cachets d'un côté et heures de l'autre : ce ne sont pas les heures retenues pour les 507 h, que donne le [tableau de bord](#tableau-de-bord).

### Export des dates

**« Exporter les dates »**, dans le menu ⋮ de la liste des contrats, télécharge un fichier CSV, qui s'ouvre directement avec LibreOffice ou Excel en français.

- La période, bornes incluses, l'employeur, l'annexe et le paiement sont facultatifs : sans eux, toutes les dates sont exportées. Quand des heures couvrent plusieurs jours, c'est le premier qui compte.
- Le fichier a une ligne par date, de la plus ancienne à la plus récente : date, employeur, libellé du contrat, base (cachet ou heures), répétition (oui ou non), heures, annexe, brut en euros et jour du paiement. Une case vide signale un contrat sans libellé, un brut à compléter ou une date à payer.
- Un cachet compte pour 12 h. Les heures sont celles saisies, avant les plafonds mensuels : ce ne sont pas les heures retenues pour les 507 h, que donne le [tableau de bord](#tableau-de-bord).
- Un nom d'employeur ou un libellé qui commence par `=`, `+`, `-` ou `@` est précédé d'une apostrophe, pour que le tableur ne le prenne pas pour une formule.

### Confidentialité

Dans l'application, chacun ne voit que ses propres données, et l'administrateur ne voit pas celles des autres. En revanche, elles ne sont pas chiffrées dans la base : la personne qui administre le serveur peut techniquement les lire.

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
| `pnpm check` | lance toutes les vérifications ci-dessous |
| `pnpm format` | met en forme le code (`pnpm format:check` pour vérifier seulement) |
| `pnpm lint` | analyse le code avec ESLint |
| `pnpm typecheck` | vérifie les types |
| `pnpm test` | lance les tests |
| `pnpm e2e` | lance les tests de bout en bout (voir plus bas) |
| `pnpm build` | compile le serveur, l'interface et les bibliothèques |
| `pnpm --filter @smi/api start` | lance le serveur compilé |
| `pnpm --filter @smi/db generate` | crée les migrations après une modification de `libs/db/src/schema.ts` et de `schema-postgresql.ts` |

### Site de présentation

Le site public est une page statique, dans `apps/site`. Il reprend les couleurs du logo et les captures de `docs/images`, et renvoie vers ce README pour l'installation. Le mettre à jour quand une fonctionnalité ou une règle qu'il décrit change.

Le workflow `.github/workflows/pages.yml` le publie sur GitHub Pages à chaque changement sur `main`. Une seule fois, choisir « GitHub Actions » comme source dans les réglages du dépôt, section « Pages ».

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
| `PUBLIC_URL` | aucun | adresse de l'application dans le navigateur, sans chemin ; obligatoire avec OIDC, SMTP et les passkeys ; en développement, `http://127.0.0.1:5173`, ou `http://localhost:5173` pour essayer les passkeys |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | aucun | fournisseur d'identité ; à renseigner tous les trois |
| `OIDC_LABEL` | `OpenID` | nom du fournisseur affiché sur les boutons |
| `SMTP_HOST`, `SMTP_FROM` | aucun | serveur d'envoi et adresse de l'expéditeur ; à renseigner tous les deux |
| `SMTP_USER`, `SMTP_PASSWORD` | aucun | identifiant et mot de passe du serveur d'envoi, facultatifs |
| `SMTP_SECURITY`, `SMTP_PORT` | `starttls`, `587` | chiffrement (`starttls`, `tls` ou `none`) et port |
| `LOG_LEVEL` | `info` | détail des journaux : `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent` |

La clé `auth-secret` et, sans `DATABASE_URL`, la base `smi.sqlite` sont créées dans `DATA_DIR` au premier lancement, et les migrations en attente sont appliquées à chaque démarrage.

`GET /api/health` indique l'état du serveur et de la base : code 200 si tout fonctionne, 503 sinon.

Les mots de passe, les sessions et la désactivation des comptes reposent sur [Better Auth](https://www.better-auth.com), configurée dans `apps/api/src/auth/auth.ts`. L'interface appelle ses routes, sous `/api/auth`, avec le client de la bibliothèque. Seules celles listées dans `apps/api/src/routes/auth.ts` sont ouvertes : une route ajoutée par une mise à jour, ou inutile à l'application, répond 404.

Les règles que la bibliothèque n'a pas sont dans un plugin, `apps/api/src/auth/rules.ts` : premier compte administrateur, invitations et inscriptions libres, refus d'un code de double authentification déjà utilisé, confirmation d'une adresse par le seul titulaire du compte, annulation des liens et alerte quand le mot de passe change. Pour le reste, l'application garde le fonctionnement de la bibliothèque : limites de requêtes, ou connexion récente exigée par certaines actions.

Le fournisseur OIDC (`apps/api/src/auth/oidc.ts`) n'est interrogé que lorsqu'une personne se connecte avec lui : s'il est en panne, il n'empêche ni le démarrage, ni la connexion par mot de passe.

Les e-mails (`apps/api/src/email`) partent avec [Nodemailer](https://nodemailer.com), en texte seul. Ceux que personne n'attend à l'écran sont envoyés après la réponse : un serveur d'envoi en panne ne bloque rien, et la durée de la réponse ne révèle pas si un compte existe. La réponse d'un serveur qui refuse un message n'est écrite dans les journaux que pour le message d'essai, car elle peut citer le lien refusé.

Pour essayer en développement, lancer [Mailpit](https://mailpit.axllent.org), qui garde les messages sans les distribuer, puis ouvrir <http://127.0.0.1:8025> :

```sh
docker run --rm -p 127.0.0.1:1025:1025 -p 127.0.0.1:8025:8025 axllent/mailpit:v1.35.1
PUBLIC_URL=http://127.0.0.1:5173 SMTP_HOST=127.0.0.1 SMTP_PORT=1025 SMTP_SECURITY=none SMTP_FROM=smi@example.org pnpm serve
```

Toute route sous `/api` exige une session, sauf si elle est déclarée avec `config: { public: true }`. Celles sous `/api/admin` et `/api/auth/admin` sont réservées à l'administrateur. Les requêtes de modification venant d'un autre site sont refusées.

Les données personnelles portent l'identifiant de leur compte (`user_id`). Les dépôts, dans `apps/api/src/repositories`, l'exigent en paramètre, et l'élément d'un autre compte répond 404, comme s'il n'existait pas. Chaque route de ce type a un test d'isolation entre deux comptes.

Les accès à la base sont asynchrones. Les vérifications suivies d'une écriture se font dans `db.transaction`, dont toutes les requêtes doivent passer par le paramètre `tx` : celles faites avec `db` attendraient sans fin la transaction en cours avec SQLite, et n'en feraient pas partie avec PostgreSQL. Les transactions passent l'une après l'autre sur les deux bases : ce que l'une vérifie reste vrai jusqu'à sa fin.

Le même code sert aux deux bases. Il lit donc les tables dans `db.tables`, qui sont celles de la base ouverte. Chaque table est décrite deux fois, dans `libs/db/src/schema.ts` pour SQLite et `libs/db/src/schema-postgresql.ts` pour PostgreSQL, et un test vérifie que les deux fichiers concordent. Sans `orderBy`, PostgreSQL ne garantit aucun ordre.

Les tests utilisent SQLite, ou PostgreSQL si `TEST_DATABASE_URL` désigne un serveur où ils peuvent créer et supprimer leurs propres bases :

```sh
docker run --rm --detach --name smi-test -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:18-alpine
TEST_DATABASE_URL=postgresql://postgres:test@127.0.0.1:55432/postgres pnpm test
docker stop smi-test
```

### Interface

L'interface s'adapte au téléphone et à l'ordinateur. Sur ordinateur, le menu affiche les pages « Paiements », « Absences et formations » et « Droits » sous « Contrats » ; sur téléphone, des boutons de la page « Contrats » y mènent. La barre du haut indique la page ouverte et le chemin pour y arriver. À droite, l'avatar du compte, qui porte les initiales tirées de l'adresse e-mail, ouvre un menu pour aller aux réglages, à la page « À propos » (nature indicative des calculs, confidentialité, code source, licence) ou se déconnecter. L'accueil affiche le tableau de bord, et les réglages permettent de choisir un thème clair, sombre ou identique à celui de l'appareil.

En développement, elle transmet au serveur les requêtes vers `/api`. Dans l'image Docker, c'est le serveur qui distribue l'interface compilée.

Couleur des boutons : `destructive` (rouge) pour une action qui supprime, retire, révoque ou désactive, y compris le bouton qui ouvre sa confirmation ; `default` (couleur principale) pour valider un formulaire ; `outline` pour le reste, dont « Annuler ».

Icône des boutons : une icône [Lucide](https://lucide.dev) précède le texte quand elle aide à reconnaître l'action, toujours la même pour une même action (`Plus` pour ajouter, `Pencil` pour modifier, `Trash2` pour supprimer ou retirer, `Save` pour enregistrer, `Download` pour télécharger, `ArrowLeft` pour revenir). « Annuler », « Fermer » et « Continuer » n'en ont pas.

Actions occasionnelles : télécharger, exporter ou réinitialiser se place dans un menu ⋮ (`ActionsMenu`), à côté de l'élément concerné. Les actions courantes (ajouter, modifier, supprimer) gardent leur bouton.

Les composants de `apps/web/src/components/ui` viennent de [shadcn/ui](https://ui.shadcn.com), dans sa version basée sur [Base UI](https://base-ui.com) (style `base-vega`), avec les couleurs et les tailles de l'application. Un lien qui ressemble à un bouton utilise `ButtonLink` : le `Button` de Base UI serait annoncé comme un bouton. Pour ajouter un composant, lancer `pnpm dlx shadcn@latest add <composant>` depuis `apps/web`, puis `pnpm format`.

Le logo est dans `apps/web/src/components/logo.tsx`, le favicon et l'icône pour téléphone dans `apps/web/public`. `apps/web/assets/app-icon.svg` est la source de `apple-touch-icon.png` (180 × 180 px), à régénérer si elle change. `docs/images/logo-light.svg` et `logo-dark.svg` sont des copies du logo pour ce README, à mettre à jour avec lui.

Les formulaires d'ajout et de modification s'ouvrent dans un tiroir (`FormDrawer`, à partir du composant « drawer » de shadcn), par-dessus la page : depuis le bas sur un téléphone, depuis la droite sur un écran plus large. Chaque tiroir est une route enfant de la page qu'il recouvre, pour que le retour en arrière le ferme et que son adresse puisse être rechargée.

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
- `trackProgress` sépare ces heures entre faites, prévues et manquantes. `doneCount` donne le décompte des seules dates faites, sur la même période, pour comparer l'annexe avec et sans les dates prévues.
- `anniversaryOf` et `examinationDate` donnent la date anniversaire et le jour de l'examen, reporté à la fin des contrats d'annexe 8 ou 10 en cours ce jour-là.

Les plafonds mensuels sont de 28 cachets (336 h) en annexe 10, et de 208 h en annexe 8, ou 250 h avec plusieurs employeurs dans le mois. Si la période ne couvre qu'une partie du mois, le plafond est divisé par 20,8 puis multiplié par le nombre de jours couverts, sans jamais dépasser 28 cachets en annexe 10.

Limites : une saisie en heures compte entièrement à sa date, même si elle couvre plusieurs jours ou plusieurs mois. Un contrat qui se termine après la période n'est pas compté, sauf un contrat d'enseignement quand l'annexe 10 est retenue. Les heures d'une formation à cheval sur le début ou la fin de la période sont réparties également entre ses jours, faute de règle connue. Les absences s'ajoutent aux plafonds mensuels, les sources ne disant pas s'ils les concernent. Lors d'une réadmission, seules comptent les dates postérieures à la fin de contrat du droit précédent, même si leur contrat avait commencé avant. L'ancienneté exigée par la clause de rattrapage peut aussi se prouver par 2 535 h en dix ans, ou avoir déjà servi à une clause précédente : l'application ne le vérifie pas. La recherche des 507 h pendant les six mois de rattrapage n'est pas gérée.

Sources : [guide France Travail](https://www.francetravail.fr/files/live/sites/PE/files/fichiers-en-telechargement/fichiers-en-telechargement---dem/GUIDE-INTERMITTENT.pdf) et [circulaire Unédic 2018-04](https://www.unedic.org/ged/documents/circulars/pdf/PRE-CIRC-Circulaire%202018-04%20du%207%20f%C3%A9vrier%202018.pdf).

## Licence

Copyright © 2026 Vincent Tabary.

L'application est un logiciel libre, sous licence [GNU AGPL, version 3](LICENSE) (`AGPL-3.0-only`), fournie sans aucune garantie. Chacun peut l'utiliser, la modifier et la redistribuer, même à des fins commerciales, à condition de :

- conserver le copyright et la licence ;
- signaler ses modifications, avec leur date, dans une version redistribuée ;
- fournir le code source complet, sous la même licence, à ceux qui reçoivent l'application ou qui utilisent une version modifiée par le réseau.

Ce résumé ne remplace pas le texte de la licence. Prévenir l'auteur d'une modification n'est pas obligatoire, mais apprécié.

## IA disclosure

This application (bug fixes, new features, tests and documentation) has been written with the assistance of [Claude Code](https://claude.com/claude-code), an AI coding assistant by Anthropic. The maintainer directed this work, made the design decisions and validated the changes before committing them.
