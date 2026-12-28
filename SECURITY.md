# Sécurité

## Versions suivies

Les correctifs de sécurité sont publiés sur la branche `main` : pour en profiter, [mettre à jour](README.md#installation) son installation.

## Signaler une faille

**Ne pas ouvrir d'issue ni de pull request** : elles sont publiques.

Utiliser le [signalement privé de GitHub](https://github.com/vtabary/suivre-mon-intermittence/security/advisories/new), que seul le mainteneur peut lire. Indiquer si possible :

- ce que la faille permet de faire ;
- les étapes pour la reproduire ;
- le commit concerné, la base utilisée (SQLite ou PostgreSQL) et la présence d'un proxy ;
- une idée de correction, s'il y en a une.

Ne pas joindre de données personnelles réelles, et ne faire d'essais que sur sa propre installation.

Le projet est maintenu par une seule personne, sur son temps libre : aucun délai de réponse n'est garanti. Merci d'attendre qu'un correctif soit publié avant de parler de la faille. Il n'y a pas de récompense, mais la personne qui signale est citée dans l'annonce, si elle le souhaite.

## Ce qui n'est pas une faille

Ces limites sont connues et documentées :

- la personne qui administre le serveur peut techniquement lire les données, qui ne sont pas chiffrées dans la base : voir [Confidentialité](https://vtabary.github.io/suivre-mon-intermittence/docs/compte/confidentialite/) ;
- l'administrateur peut réinitialiser le mot de passe et la double authentification d'un compte : voir [Gérer les comptes](https://vtabary.github.io/suivre-mon-intermittence/docs/administrer/comptes/) ;
- sans HTTPS, les échanges ne sont pas protégés : voir [Derrière un proxy HTTPS](https://vtabary.github.io/suivre-mon-intermittence/docs/installer/proxy-https/).
