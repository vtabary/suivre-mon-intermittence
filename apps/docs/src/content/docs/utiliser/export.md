---
title: Export des dates
description: Télécharger ses dates dans un fichier CSV.
---

**« Exporter les dates »**, dans le menu ⋮ de la liste des contrats, télécharge un fichier CSV, qui s'ouvre directement avec LibreOffice ou Excel en français.

- La période, bornes incluses, l'employeur, l'annexe et le paiement sont facultatifs : sans eux, toutes les dates sont exportées. Quand des heures couvrent plusieurs jours, c'est le premier qui compte.
- Le fichier a une ligne par date, de la plus ancienne à la plus récente : date, employeur, libellé du contrat, base (cachet ou heures), répétition (oui ou non), heures, annexe, brut en euros et jour du paiement. Une case vide signale un contrat sans libellé, un brut à compléter ou une date à payer.
- Un cachet compte pour 12 h. Les heures sont celles saisies, avant les plafonds mensuels : ce ne sont pas les heures retenues pour les 507 h, que donne le [tableau de bord](/suivre-mon-intermittence/docs/utiliser/accueil/).
- Un nom d'employeur ou un libellé qui commence par `=`, `+`, `-` ou `@` est précédé d'une apostrophe, pour que le tableur ne le prenne pas pour une formule.
