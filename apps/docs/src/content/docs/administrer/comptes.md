---
title: Gérer les comptes
description: Désactiver un compte, réinitialiser un mot de passe ou une double authentification.
---

La page « Administration » affiche l'état du serveur et de sa base de données, liste les comptes et permet de :

- **désactiver un compte** : il est aussitôt déconnecté de tous ses appareils et ne peut plus se connecter. Ses données sont conservées, et il peut être réactivé ;
- **réinitialiser une double authentification**, si la personne a perdu son appareil : l'application d'authentification, les codes de secours et les passkeys du compte sont supprimés, et tous ses appareils déconnectés. Son mot de passe suffit alors pour se connecter ;
- **réinitialiser un mot de passe** : l'application crée un lien à transmettre soi-même, par un moyen privé. Il ne sert qu'une fois, dans les 24 heures, et n'est affiché qu'à sa création. En créer un autre annule le précédent. L'ancien mot de passe reste valable tant que le lien n'a pas servi ; ensuite, les autres appareils du compte sont déconnectés. La double authentification reste demandée.

Les deux réinitialisations sont dans le menu ⋮ du compte. Ces actions sont impossibles sur le compte administrateur. Supprimer un compte n'en fait pas partie : seule la personne concernée peut [supprimer le sien](/suivre-mon-intermittence/docs/compte/connexion/#supprimer-son-compte), depuis ses réglages. L'administrateur ne voit pas les données des autres comptes dans l'application, mais il pourrait utiliser lui-même un lien de réinitialisation, après avoir réinitialisé la double authentification, pour entrer dans un compte : la personne le remarquerait, car son mot de passe ne fonctionnerait plus.
