---
title: Export des dates
description: Télécharger ses dates dans un fichier CSV.
---

**« Exporter les dates »**, en haut de la page « Contrats » (dans le menu ⋮ sur téléphone), télécharge un fichier CSV, qui s'ouvre directement avec LibreOffice ou Excel en français.

- Le fichier contient les dates des contrats affichés : les [filtres de la liste](/docs/utiliser/contrats/#filtrer-la-liste) s'appliquent donc aussi à l'export. Sans filtre, toutes les dates sont exportées. Le nombre de dates est indiqué sous la liste.
- Avec une période, seules les dates comprises entre ses bornes, incluses, sont exportées, même si le contrat en a d'autres. Quand des heures couvrent plusieurs jours, c'est le premier qui compte.
- Les autres filtres portent sur le contrat entier. Avec « À payer », un contrat payé en partie est exporté avec toutes ses dates : la colonne « Payé le » les distingue.
- Le fichier a une ligne par date, de la plus ancienne à la plus récente : date, employeur, libellé du contrat, base (cachet ou heures), répétition (oui ou non), heures, annexe, brut en euros, jour du paiement, puis début, fin et statut du contrat. Une case vide signale un contrat sans libellé, un brut à compléter ou une date à payer.
- Un cachet compte pour 12 h. Les heures sont celles saisies, avant les plafonds mensuels : ce ne sont pas les heures retenues pour les 507 h, que donne le [tableau de bord](/docs/utiliser/accueil/).
- Le fichier peut être [réimporté](/docs/utiliser/import/), par exemple dans un autre compte.
- Un nom d'employeur ou un libellé qui commence par `=`, `+`, `-` ou `@` est précédé d'une apostrophe, pour que le tableur ne le prenne pas pour une formule.
