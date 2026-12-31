---
title: Se protéger des robots
description: Activer ou non un captcha sur les formulaires ouverts sans compte.
---

Dans la page « Administration », l'interrupteur « Captcha » protège les formulaires ouverts sans compte. Il est désactivé par défaut. Il est surtout utile si l'application est accessible depuis Internet, et plus encore si les [inscriptions sont libres](/docs/administrer/inviter/#ouvrir-les-inscriptions).

## Formulaires concernés

- la connexion avec un mot de passe ;
- la création d'un compte, même avec un lien d'invitation ;
- la demande d'un lien, pour un mot de passe oublié.

La connexion avec une passkey ou un fournisseur d'identité n'est pas concernée, ni les personnes déjà connectées.

## Ce que voient les visiteurs

Par défaut, il n'y a ni image à reconnaître, ni case à cocher. À l'envoi du formulaire, l'appareil fait un calcul, en général d'une à quelques secondes, plus long sur un vieux téléphone. Une phrase au-dessus du bouton l'explique.

Le calcul est demandé et vérifié par le serveur de l'application : aucun autre site n'est contacté, et aucun cookie n'est ajouté. Il n'y a ni compte à créer ni clé à configurer.

## Utiliser Cloudflare Turnstile

Pour une instance publique visée par des robots, [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) peut remplacer le calcul. Il est plus difficile à contourner, mais dépend d'un service extérieur.

1. Dans le tableau de bord de Cloudflare, créer un widget Turnstile pour le nom de domaine de l'application.
2. Ajouter les deux clés au fichier `.env` :

   ```sh
   SMI_TURNSTILE_SITE_KEY=…
   SMI_TURNSTILE_SECRET_KEY='…'
   ```

3. Relancer `docker compose up --detach`, puis activer l'interrupteur « Captcha ».
4. **Rester connecté, et essayer de se connecter dans une fenêtre privée.** Si les clés sont fausses, plus personne ne peut se connecter avec un mot de passe.

À savoir :

- Cloudflare n'est contacté qu'à l'envoi d'un formulaire concerné. Il reçoit l'adresse IP du visiteur et des informations sur son navigateur, mais ni son adresse e-mail, ni son mot de passe. La page « Mentions légales et confidentialité » l'indique d'elle-même.
- Une case à cocher peut s'afficher.
- Le serveur doit pouvoir joindre `challenges.cloudflare.com`. Si Cloudflare est en panne ou bloqué par le navigateur, les formulaires concernés sont refusés. Les passkeys et le fournisseur d'identité fonctionnent toujours.
- Pour débloquer la connexion, retirer les deux clés du fichier `.env` et relancer l'application : le calcul reprend sa place.

## Limites du calcul

Ce calcul arrête les robots qui remplissent les formulaires sans exécuter la page, et rend les envois en masse plus coûteux. Il n'arrête pas une personne qui écrit un programme pour cette application précise. Les [limites de tentatives](/docs/compte/connexion/) par adresse IP restent actives, avec ou sans captcha. La protection la plus sûre contre les faux comptes reste de laisser les inscriptions fermées et d'envoyer des invitations.
