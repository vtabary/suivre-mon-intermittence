---
title: Derrière un proxy HTTPS
description: Déclarer le proxy qui donne accès à l’application en HTTPS.
---

Indiquer dans `SMI_TRUSTED_PROXIES` l'adresse du proxy telle que le conteneur la voit : IP ou plage CIDR, séparées par des virgules, par exemple `172.18.0.1`. Le proxy doit transmettre `X-Forwarded-For` et `X-Forwarded-Proto`.

Sans ce réglage, le cookie de connexion n'est pas réservé au HTTPS, et les tentatives de connexion et d'inscription de tous les visiteurs sont comptées ensemble. Ne pas y mettre d'adresses autres que celles du proxy : elles pourraient contourner cette limite.

L'application envoie elle-même ses en-têtes de sécurité, dont `Content-Security-Policy` : ne pas les remplacer dans le proxy.

## Rester en HTTPS

Une fois le proxy déclaré, l'application demande aux navigateurs de ne plus accepter que le HTTPS à cette adresse (`Strict-Transport-Security`). Ils le retiennent 30 jours après chaque visite, pour tous les ports de ce nom de domaine, mais pas pour ses sous-domaines.

Mettre `SMI_HSTS=false` si le HTTPS peut être abandonné, si un autre service du même nom n'est accessible qu'en HTTP, ou si le proxy envoie déjà cet en-tête. Les navigateurs qui l'ont déjà reçu continuent de l'appliquer jusqu'à la fin des 30 jours.

Sans proxy déclaré, ou en HTTP, rien n'est envoyé.
