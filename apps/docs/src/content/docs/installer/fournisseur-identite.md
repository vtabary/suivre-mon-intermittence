---
title: Fournisseur d’identité (OIDC)
description: Se connecter avec Authentik, Authelia, Keycloak ou un autre fournisseur OpenID Connect.
---

En plus des mots de passe, l'application accepte un fournisseur compatible OpenID Connect : Authentik, Authelia, Keycloak, Dex…

## Configurer

Des [exemples](#exemples) pour Authentik, Authelia et Keycloak sont plus bas.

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

## Exemples

Dans ces exemples, l'application est à l'adresse `https://smi.example.org` et le fournisseur à `https://auth.example.org`. Ils ont été essayés avec Authentik 2026.11, Authelia 4.39 et Keycloak 26.8 ; les libellés peuvent changer d'une version à l'autre.

### Authentik

1. Dans l'interface d'administration, ouvrir « Applications », puis « New Application ». Donner un nom et `suivre-mon-intermittence` comme « Slug ».
2. Choisir « OAuth2/OpenID Provider ».
3. Régler le fournisseur :
   - « Authorization Flow » : `default-provider-authorization-implicit-consent`, ou `explicit-consent` pour demander l'accord de chacun ;
   - « Client Type » : « Confidential » ;
   - « Redirect URIs » : ajouter `https://smi.example.org/api/oidc/callback` ;
   - « Signing Key » : garder une clé, par exemple « authentik Self-signed Certificate » ;
   - ne pas choisir de clé de chiffrement (« Encryption Key »).
4. Copier « Client ID » et « Client Secret », puis valider les dernières étapes. « Configure Bindings » permet de réserver l'application à certaines personnes.

```sh
SMI_PUBLIC_URL=https://smi.example.org
SMI_OIDC_ISSUER=https://auth.example.org/application/o/suivre-mon-intermittence
SMI_OIDC_CLIENT_ID=le Client ID
SMI_OIDC_CLIENT_SECRET='le Client Secret'
SMI_OIDC_LABEL=Authentik
```

Depuis sa version 2025.10, Authentik déclare les adresses e-mail non vérifiées. Si l'envoi d'e-mails est configuré, les personnes inscrites de cette façon doivent donc confirmer la leur avant d'utiliser l'application.

### Authelia

1. Créer un secret. La commande affiche le secret (« Random Password ») et son empreinte (« Digest ») :

   ```sh
   docker run --rm authelia/authelia:latest authelia crypto hash generate pbkdf2 --variant sha512 --random --random.length 72 --random.charset rfc3986
   ```

2. Ajouter le client dans `configuration.yml`, avec l'empreinte, puis redémarrer Authelia. Le fournisseur OpenID Connect doit déjà y être activé, avec une clé RS256 (voir la [documentation d'Authelia](https://www.authelia.com/configuration/identity-providers/openid-connect/provider/)) :

   ```yaml
   identity_providers:
     oidc:
       clients:
         - client_id: suivre-mon-intermittence
           client_name: Suivre mon intermittence
           client_secret: '$pbkdf2-sha512$…'
           authorization_policy: two_factor
           redirect_uris:
             - https://smi.example.org/api/oidc/callback
           scopes:
             - openid
             - email
           require_pkce: true
           pkce_challenge_method: S256
           token_endpoint_auth_method: client_secret_basic
   ```

   Mettre `one_factor` si la double authentification n'est pas utilisée dans Authelia.

3. Dans le `.env` de l'application, mettre le secret, et non l'empreinte :

```sh
SMI_PUBLIC_URL=https://smi.example.org
SMI_OIDC_ISSUER=https://auth.example.org
SMI_OIDC_CLIENT_ID=suivre-mon-intermittence
SMI_OIDC_CLIENT_SECRET='le secret'
SMI_OIDC_LABEL=Authelia
```

### Keycloak

1. Dans la console d'administration, choisir le « realm », puis « Clients » et « Create client ».
2. « General settings » : `suivre-mon-intermittence` comme « Client ID ».
3. « Capability config » : activer « Client authentication », garder « Standard flow » seul coché et, si l'option est proposée, activer « Require PKCE » avec la méthode `S256`.
4. « Login settings » : `https://smi.example.org/api/oidc/callback` dans « Valid redirect URIs ». Enregistrer.
5. Copier « Client Secret » dans l'onglet « Credentials ».

Chaque personne doit avoir une adresse e-mail dans Keycloak. L'adresse du fournisseur contient le nom du realm, ici `mon-realm` :

```sh
SMI_PUBLIC_URL=https://smi.example.org
SMI_OIDC_ISSUER=https://auth.example.org/realms/mon-realm
SMI_OIDC_CLIENT_ID=suivre-mon-intermittence
SMI_OIDC_CLIENT_SECRET='le Client Secret'
SMI_OIDC_LABEL=Keycloak
```

## Si le fournisseur n'est pas joignable

La page « Administration » l'indique. Vérifier que l'adresse de `SMI_OIDC_ISSUER`, suivie de `/.well-known/openid-configuration`, s'ouvre dans un navigateur, puis qu'elle répond aussi depuis le conteneur :

```sh
docker compose exec app node -e "fetch(process.env.OIDC_ISSUER + '/.well-known/openid-configuration').then((r) => console.log(r.status), (e) => console.log(e.cause))"
```

La réponse attendue est `200`. Une erreur de certificat signifie que celui du fournisseur vient d'une autorité privée, que l'application ne connaît pas. Placer le certificat de cette autorité, lisible par tous, à côté de `compose.yml`, et créer `compose.override.yml` :

```yaml
services:
  app:
    environment:
      NODE_EXTRA_CA_CERTS: /ca.crt
    volumes:
      - ./ca.crt:/ca.crt:ro
```

Si `.env` contient `COMPOSE_FILE`, y ajouter `:compose.override.yml`.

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
