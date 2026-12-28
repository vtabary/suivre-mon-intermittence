---
title: Derrière un proxy HTTPS
description: Déclarer le proxy qui donne accès à l’application en HTTPS.
---

Indiquer dans `SMI_TRUSTED_PROXIES` l'adresse du proxy telle que le conteneur la voit : IP ou plage CIDR, séparées par des virgules, par exemple `172.18.0.1`. Le proxy doit transmettre `X-Forwarded-For` et `X-Forwarded-Proto`.

Sans ce réglage, le cookie de connexion n'est pas réservé au HTTPS, et les tentatives de connexion et d'inscription de tous les visiteurs sont comptées ensemble. Ne pas y mettre d'adresses autres que celles du proxy : elles pourraient contourner cette limite.
