---
title: Contrats et dates
description: Saisir ses contrats, ses cachets et ses heures.
---

![Liste des contrats, séparés par année, avec leur état et celui du paiement](../../../../../../docs/images/contrats-desktop.png)

**La page « Contrats »** liste les contrats, du plus récent au plus ancien et séparés par année civile, selon leur début, et permet de les ajouter, de les modifier et de les supprimer. L'employeur doit d'abord être ajouté dans la page « Employeurs ».

- Un contrat a un employeur, un libellé facultatif (par exemple le titre du spectacle), une annexe (10, 8, enseignement ou régime général), un statut (en attente de signature ou signé), un début et une fin. Un contrat signé s'affiche « Terminé » dès le lendemain de sa fin : ce statut ne se choisit pas. L'annexe proposée est celle du dernier contrat saisi, ou l'annexe 10 la première fois.
- Il réunit une ou plusieurs dates, comprises entre son début et sa fin. Pour un contrat d'un jour, il suffit d'indiquer le début : la fin et la date le suivent.
- Une date se tape sous la forme `jj/mm/aaaa`, sans avoir à écrire les barres, ou se choisit dans le calendrier du champ.
- **Pour saisir plusieurs dates d'un coup**, remplir la première, puis « Dupliquer » : chaque jour choisi dans le calendrier devient une date avec les mêmes informations, que l'on peut ensuite modifier. Le calendrier se limite aux jours du contrat. Si son début et sa fin sont encore vides, ils sont déduits des jours choisis.
- En annexe 10, une date est soit un cachet, compté pour un forfait de 12 h, soit un nombre d'heures, par exemple pour une répétition. Pour deux cachets le même jour, ajouter deux fois la date, ou la dupliquer sur le même jour.
- En annexe 8, et dans les autres cas, une date se compte toujours en heures.
- Des heures peuvent couvrir plusieurs jours : la date est alors le premier.
- Les heures s'écrivent avec deux décimales au plus : 7,5 pour 7 h 30.
- Le brut, avant l'abattement pour frais professionnels, est facultatif. La liste indique « brut à compléter » tant qu'il manque pour une date.

Pour ajouter beaucoup de contrats à la fois, voir [Import de contrats](/docs/utiliser/import/).

## Filtrer la liste

Le filtre, à déplier au-dessus de la liste, combine l'employeur, le libellé, l'annexe, le statut et une période, bornes incluses. Une partie du libellé suffit, sans tenir compte des majuscules ni des accents. Un contrat est gardé dès qu'un de ses jours, du début à la fin, tombe dans la période. Le filtre fait partie de l'adresse de la page : il reste en place après la modification d'un contrat, et peut se garder en favori.

## Supprimer un contrat

Supprimer un contrat supprime aussi ses dates, définitivement. Comme pour un employeur ou une passkey, une boîte de dialogue demande de confirmer.
