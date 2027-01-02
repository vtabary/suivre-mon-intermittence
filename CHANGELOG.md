# Journal des changements

Les changements visibles par les utilisateurs sont notés ici, du plus récent au plus ancien, selon le format de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

## [Unreleased]

- Un assistant s'ouvre à la première connexion : situation, droit, contrats, puis absences et formations. La jauge des 507 h se remplit pendant la saisie. Chaque étape est enregistrée aussitôt, et l'assistant peut être quitté puis repris depuis l'accueil. Les comptes qui ont déjà un droit, un contrat, une absence ou une formation ne le voient pas.
- Une instance publique peut compter les pages ouvertes avec Matomo, avec `SMI_MATOMO_URL` et `SMI_MATOMO_SITE_ID`. Rien n'est mesuré par défaut. Il n'y a pas de cookie, aucune donnée saisie n'est envoyée, et chacun peut refuser dans la page « Mentions légales et confidentialité ».
- **Si l'envoi d'e-mails est configuré, un membre doit confirmer son adresse avant d'utiliser l'application, y compris s'il est déjà inscrit.** L'écran affiché en attendant permet de recevoir un autre lien ou de corriger l'adresse. Avant la mise à jour, vérifier l'envoi avec le message d'essai de la page « Administration ». L'administrateur n'est pas bloqué, et rien ne change sans envoi d'e-mails.
- Les e-mails envoyés par l'application sont mis en page, avec un bouton pour ouvrir le lien, en clair ou en sombre selon l'appareil. Une version en texte simple est toujours jointe.

## [0.4.0] - 2026-12-31

- L'allocation de chaque mois est aussi estimée pour un droit au chômage du régime général, une fois son allocation journalière saisie : le mois en cours sur l'accueil et dans « Droits et absences », tous les mois jusqu'à la fin de droits estimée avec « Voir l'allocation mois par mois ».
- « Ajouter un droit » propose aussi le chômage du régime général. L'accueil et « Droits et absences » indiquent alors à partir de quel jour le droit d'option peut être demandé, pour passer en annexe 8 ou 10, avec le calcul des heures et des montants. La fin de droits au chômage est estimée selon les salaires saisis, et l'accueil rappelle de mettre à jour les jours restants quand ils datent de plus d'un mois.
- L'accueil estime l'allocation du mois en cours, nette et brute, avec le nombre de jours indemnisés, une fois saisie l'allocation journalière du droit en cours.
- « Droits et absences » estime ce que chaque mois du droit en cours rapporte, une fois son allocation journalière saisie. « Voir l'allocation mois par mois » montre les jours indemnisés, les montants brut et net, et le calcul : jours retirés par le travail et les absences, plafond de cumul avec les salaires, délai d'attente et franchises.
- L'accueil indique aussi les jours non indemnisés au début du prochain droit : délai d'attente, franchise congés payés et franchise salaires. Leur calcul et leur répartition par mois sont dans « Voir le calcul de l'allocation ». Les franchises notifiées par France Travail peuvent être saisies avec un droit.
- L'accueil estime l'allocation journalière du prochain droit, brute et nette, à partir du brut des contrats, des heures et du profil. « Voir le calcul de l'allocation » en montre chaque étape. C'est une estimation : seul France Travail fait foi.
- L'application peut s'installer sur un téléphone ou une tablette, depuis « Installer l'application » dans le menu, et sur un ordinateur depuis le navigateur. Elle s'ouvre alors depuis une icône, sans la barre du navigateur. Il faut une adresse en HTTPS, et le serveur doit rester joignable : la consultation hors ligne n'est pas encore disponible.
- L'administrateur peut activer un captcha, désactivé par défaut, sur les formulaires ouverts sans compte : connexion, création d'un compte et mot de passe oublié. L'appareil fait un calcul à l'envoi : il n'y a pas d'image à reconnaître, et aucun autre site n'est contacté. Une instance publique peut utiliser Cloudflare Turnstile à la place, avec `SMI_TURNSTILE_SITE_KEY` et `SMI_TURNSTILE_SECRET_KEY`.
- Sur l'accueil, les heures des contrats en attente de signature ne sont plus mêlées aux heures prévues : elles ont leur propre chiffre, et leur partie hachurée dans la jauge, après les heures prévues. L'image téléchargée et le graphique « Heures par mois » les séparent aussi.
- La page des employeurs est refaite : pour chacun, le nombre de contrats, les heures, le brut total et ce qui reste à payer, avec un lien vers ses contrats et ses paiements. Une recherche porte sur le nom et le SIRET. La suppression se fait depuis le crayon, avec la modification.

## [0.3.0] - 2026-12-31

- L'application a de nouvelles couleurs, de nouvelles polices et un nouveau menu. « Ajouter un contrat » est accessible depuis toutes les pages.
- Le menu indique le nombre de contrats passés à payer, à côté de « Paiements ».
- Sur téléphone, « Paiements » est dans la barre du bas, et l'avatar ouvre un menu avec les droits et absences, les employeurs et les réglages.
- L'apparence claire ou sombre se choisit aussi depuis le menu, sans passer par les réglages.
- L'accueil est refait : la jauge dans un grand panneau de couleur, ce qu'il y a à faire (droit à saisir, paiements à réclamer, contrats à signer), les prochaines dates et les heures de chaque mois, avec un lien vers les contrats du mois. Le détail du calcul s'ouvre dans un tiroir.
- Le calendrier est refait : une barre relie les jours d'un même contrat, avec l'employeur et les cachets ou les heures. « Dates du mois » liste les contrats, les absences et les formations du mois. Un point rouge signale une date qui reste à payer.
- La page des contrats est refaite : les contrats en cours ou à venir sont séparés des contrats passés, avec leurs totaux. La recherche porte aussi sur l'employeur, et un filtre montre les contrats à payer ou payés. Les dates d'un contrat se déplient sous sa ligne.
- « Exporter les dates » télécharge directement les dates des contrats affichés dans la liste, selon ses filtres. La page d'export séparée est supprimée.
- Le formulaire d'un contrat est refait, dans une page à part : les jours travaillés se touchent dans un calendrier, les mêmes réglages s'appliquent à toutes les dates, sauf à celles réglées à part, et le début et la fin du contrat suivent les jours choisis. Un résumé montre ce que le contrat apporte au prochain droit avant de l'enregistrer. Les employeurs les plus utilisés sont proposés en premier, et un nouvel employeur s'ajoute depuis cette page.
- **Les paiements se saisissent par contrat, et non plus date par date. Ceux qui étaient déjà saisis sont effacés à la mise à jour : tous les contrats redeviennent à payer, et il faut les saisir à nouveau.** Pour garder une trace des anciens, exporter les dates avant la mise à jour.
- La page des paiements est refaite avec trois listes, « À payer », « À venir » et « Payés », groupées par employeur, avec ce que chacun doit. Tous les contrats d'un employeur se cochent d'un coup, et le total de la sélection reste visible pendant le choix. Un crayon ouvre le contrat, par exemple pour compléter son brut.
- Les droits, les absences et les formations sont réunis dans une seule page, « Droits et absences ». Le droit en cours y montre les jours qui restent, le jour de l'examen et l'allocation, et les droits précédents sont comptés pour la clause de rattrapage. La suppression se fait depuis le crayon, avec la modification.
- Le navigateur bloque les scripts étrangers à l'application, et aucun autre site ne peut plus l'afficher dans un cadre (iframe).
- **Derrière un proxy HTTPS déclaré dans `SMI_TRUSTED_PROXIES`, les navigateurs refusent désormais le HTTP à l'adresse de l'application, pendant 30 jours après chaque visite.** Pour garder la possibilité de revenir au HTTP, mettre `SMI_HSTS=false` avant la mise à jour.
- L'adresse e-mail du compte se change depuis les réglages. Si l'envoi d'e-mails est configuré, la nouvelle adresse doit d'abord être confirmée avec un lien.
- Dans un fichier à importer, « Payé le » doit être le même sur toutes les lignes d'un contrat.

## [0.2.0] - 2026-12-29

- Plusieurs contrats s'ajoutent d'un coup, avec « Importer des contrats » dans le menu ⋮ de la liste : coller un tableau copié depuis un tableur, ou choisir un fichier CSV. Un aperçu permet de vérifier avant d'enregistrer.
- L'export des dates indique aussi le début, la fin et le statut du contrat, dans trois nouvelles colonnes à la fin. Un fichier exporté peut ainsi être réimporté.
- « À payer » ne s'affiche plus sur les contrats en attente de signature, dans la liste des contrats et dans celle des paiements.
- La jauge de l'accueil a un trait blanc qui montre la part de la période déjà passée, pour savoir si les heures faites sont en avance ou en retard.

## [0.1.1] - 2026-12-29

- L'application s'installe avec une image Docker déjà construite, pour `amd64` et `arm64` : il n'est plus nécessaire de copier le dépôt ni de la compiler.
- Une date hors limites, par exemple une fin de contrat avant son début, est signalée sous le champ dès la saisie. Elle ne vide plus le calendrier du bouton « Dupliquer ».

## [0.1.0] - 2026-12-29

Première version publique. L'application permet de :

- saisir ses employeurs, ses contrats, ses absences, ses formations et ses droits ;
- suivre ses heures sur les 507 exigées, avec le détail du calcul et l'annexe du prochain droit ;
- suivre les paiements et le reste à payer par employeur ;
- voir ses dates dans un calendrier et les exporter en CSV ;
- partager l'application entre plusieurs comptes, sur invitation ou par inscription libre ;
- se connecter par mot de passe, passkey ou fournisseur d'identité (OIDC), avec une double authentification facultative ;
- supprimer son compte et toutes ses données, sauf pour l'administrateur ;
- lire les mentions légales et la politique de confidentialité sans compte, avec les coordonnées indiquées par l'administrateur ;
- choisir entre SQLite et PostgreSQL.
