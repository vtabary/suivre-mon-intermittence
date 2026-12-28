---
title: Double authentification et passkeys
description: Protéger son compte avec un code ou se connecter sans mot de passe.
---

Facultatives, elles s'activent par chacun dans ses réglages. La double authentification demande de saisir de nouveau son mot de passe ; l'ajout d'une passkey, de s'être connecté depuis moins de 24 heures.

## Double authentification

Après le mot de passe, l'application demande un code à 6 chiffres, affiché par une application d'authentification (Aegis, Ente Auth, 2FAS, un gestionnaire de mots de passe…).

- Dix codes de secours sont affichés une seule fois, à l'activation. Chacun remplace une fois le code de l'application. Les garder ailleurs que sur le téléphone ; les réglages indiquent combien il en reste et permettent de les remplacer.
- Un code ne sert qu'une fois. Après 5 codes faux, il faut saisir de nouveau le mot de passe ; après 10, les codes du compte sont refusés pendant 15 minutes.
- L'heure du serveur et celle du téléphone doivent être justes, à 30 secondes près.
- **L'administrateur dépend de ses codes de secours :** personne ne peut réinitialiser sa double authentification.

## Passkeys

Elles connectent sans mot de passe ni code, avec l'empreinte, le visage ou le code de l'appareil, ou avec une clé de sécurité. Le mot de passe reste utilisable à côté ; une passkey n'active donc pas la double authentification.

- Elles exigent `SMI_PUBLIC_URL`, avec une adresse en HTTPS et un nom de domaine, ou `http://localhost:3000` sur la machine elle-même. Sinon, ou si l'on ouvre l'application par une autre adresse, elles ne sont pas proposées.
- Elles sont attachées à ce nom de domaine : en changer les rend inutilisables.
- Changer de mot de passe ne supprime pas les passkeys. En cas de doute, vérifier leur liste dans les réglages.
