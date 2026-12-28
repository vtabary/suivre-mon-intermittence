---
title: Fournisseur d’identité (OIDC)
description: Se connecter avec Authentik, Authelia, Keycloak ou un autre fournisseur OpenID Connect.
---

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

## Qui peut se connecter

- Un compte existant se lie depuis les réglages, une fois connecté, puis se délie de la même façon. Une adresse e-mail identique ne suffit jamais à donner accès à un compte.
- Un lien d'invitation permet aussi de créer son compte avec le fournisseur.
- L'interrupteur « Inscription avec … » de la page « Administration » crée un compte à la première connexion de toute personne que le fournisseur accepte. Il est désactivé par défaut, et indépendant des inscriptions libres.
- Le premier compte, administrateur, est toujours créé avec un mot de passe.

## À savoir

- La double authentification de l'application n'est pas demandée après une connexion avec le fournisseur : c'est à lui de l'exiger.
- La connexion par mot de passe reste toujours disponible, par exemple si le fournisseur est en panne.
- Un compte sans mot de passe ne peut pas être délié. Pour en obtenir un, demander un lien de réinitialisation à l'administrateur.
- Un compte lié est reconnu par l'adresse du fournisseur et l'identifiant qu'il attribue. Changer `SMI_OIDC_ISSUER` rompt donc tous les liens.
- Désactiver quelqu'un chez le fournisseur ne ferme pas ses sessions dans l'application : désactiver aussi son compte dans la page « Administration ». De même, se déconnecter de l'application ne déconnecte pas du fournisseur.
- Les jetons du fournisseur ne sont pas conservés.
