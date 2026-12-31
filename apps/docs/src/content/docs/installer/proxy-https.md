---
title: Derrière un proxy HTTPS
description: Déclarer le proxy qui donne accès à l’application en HTTPS.
---

L'application ne gère pas le HTTPS elle-même : c'est le rôle d'un proxy, comme Caddy, nginx ou Traefik. Il faut un nom de domaine qui mène au serveur ; `smi.example.org` est à remplacer par le sien. Le HTTPS est aussi nécessaire pour [installer l'application sur un appareil](/docs/utiliser/installer-sur-un-appareil/).

Il y a deux choses à faire : configurer le proxy, selon l'un des exemples ci-dessous, puis le [déclarer à l'application](#déclarer-le-proxy).

## Proxy installé sur la machine

L'application écoute sur `127.0.0.1:3000` : le proxy la joint à cette adresse, et `SMI_HOST` n'est pas à changer.

### Caddy

Dans le `Caddyfile`. Caddy obtient le certificat et transmet les en-têtes nécessaires tout seul :

```txt
smi.example.org {
	reverse_proxy 127.0.0.1:3000
}
```

### nginx

Avec un certificat déjà obtenu, par exemple avec [Certbot](https://certbot.eff.org) :

```nginx
server {
    listen 80;
    server_name smi.example.org;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name smi.example.org;

    ssl_certificate     /etc/letsencrypt/live/smi.example.org/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/smi.example.org/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Adresse à déclarer

Le conteneur voit ce proxy sous l'adresse de la passerelle de son réseau Docker, que cette commande affiche une fois l'application lancée :

```sh
docker network inspect suivre-mon-intermittence_default --format '{{(index .IPAM.Config 0).Gateway}}'
```

Elle peut changer après un `docker compose down` : la vérifier alors à nouveau.

## Proxy dans un conteneur

Le proxy et l'application doivent partager un réseau Docker. Ne pas modifier `compose.yml`, que les mises à jour remplacent : créer à côté un fichier `compose.override.yml`, que Docker Compose lit aussi.

### Traefik

Cet exemple suppose un Traefik déjà en service, avec un réseau Docker nommé `proxy`, un point d'entrée `websecure` et un résolveur de certificats `letsencrypt`. Adapter ces trois noms :

```yaml
# compose.override.yml
services:
  app:
    networks: [default, proxy]
    labels:
      - traefik.enable=true
      - traefik.docker.network=proxy
      - traefik.http.routers.smi.rule=Host(`smi.example.org`)
      - traefik.http.routers.smi.entrypoints=websecure
      - traefik.http.routers.smi.tls.certresolver=letsencrypt
      - traefik.http.services.smi.loadbalancer.server.port=3000

networks:
  proxy:
    external: true
```

Si `.env` contient `COMPOSE_FILE`, par exemple pour PostgreSQL, ce fichier n'est plus lu automatiquement : l'ajouter à la fin de la liste, comme dans `COMPOSE_FILE=compose.yml:compose.postgresql.yml:compose.override.yml`.

### Adresse à déclarer

L'adresse du conteneur du proxy peut changer à chaque redémarrage. Déclarer plutôt la plage de leur réseau, ici `proxy` :

```sh
docker network inspect proxy --format '{{(index .IPAM.Config 0).Subnet}}'
```

Tous les conteneurs de ce réseau sont alors considérés comme des proxys : ne pas y mettre un service auquel on ne fait pas confiance.

## Déclarer le proxy

Dans `.env`, avec l'adresse trouvée ci-dessus, puis relancer `docker compose up --detach` :

```sh
SMI_TRUSTED_PROXIES=172.18.0.1
SMI_PUBLIC_URL=https://smi.example.org
```

`SMI_TRUSTED_PROXIES` accepte des IP et des plages CIDR, séparées par des virgules. Un autre proxy que ceux de cette page convient aussi, s'il transmet `Host`, `X-Forwarded-For` et `X-Forwarded-Proto`.

Sans ce réglage, le cookie de connexion n'est pas réservé au HTTPS, et les tentatives de connexion et d'inscription de tous les visiteurs sont comptées ensemble. Ne pas y mettre d'adresses autres que celles du proxy : elles pourraient contourner cette limite.

L'application envoie elle-même ses en-têtes de sécurité, dont `Content-Security-Policy` : ne pas les remplacer dans le proxy.

### Vérifier

```sh
curl -sI https://smi.example.org | grep -i strict-transport-security
```

Une ligne `strict-transport-security` s'affiche si le proxy est bien déclaré. Si rien ne s'affiche, l'adresse n'est pas la bonne, ou le proxy ne transmet pas `X-Forwarded-Proto`, sauf si `SMI_HSTS=false`.

## Rester en HTTPS

Une fois le proxy déclaré, l'application demande aux navigateurs de ne plus accepter que le HTTPS à cette adresse (`Strict-Transport-Security`). Ils le retiennent 30 jours après chaque visite, pour tous les ports de ce nom de domaine, mais pas pour ses sous-domaines.

Mettre `SMI_HSTS=false` si le HTTPS peut être abandonné, si un autre service du même nom n'est accessible qu'en HTTP, ou si le proxy envoie déjà cet en-tête. Les navigateurs qui l'ont déjà reçu continuent de l'appliquer jusqu'à la fin des 30 jours.

Sans proxy déclaré, ou en HTTP, rien n'est envoyé.
