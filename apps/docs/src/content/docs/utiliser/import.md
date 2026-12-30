---
title: Import de contrats
description: Ajouter plusieurs contrats d'un coup, depuis un tableur ou un fichier CSV.
---

**« Importer des contrats »**, en haut de la page « Contrats » (dans le menu ⋮ sur téléphone), ajoute plusieurs contrats à partir d'un tableau.

1. Coller les cases copiées depuis LibreOffice ou Excel, ou choisir un fichier CSV.
2. « Vérifier le tableau » affiche les contrats trouvés. Rien n'est encore enregistré.
3. Décocher les contrats à laisser de côté, puis importer. Tous les contrats cochés sont enregistrés, ou aucun en cas d'échec.

## Préparer le tableau

Le tableau a une ligne par date, et sa première ligne nomme les colonnes, dans n'importe quel ordre. « Télécharger un modèle » donne un exemple à remplir, et un fichier obtenu par l'[export](/docs/utiliser/export/) convient aussi.

| Colonne | Contenu |
|---|---|
| Date | Obligatoire, par exemple `01/06/2026`. |
| Employeur | Obligatoire. |
| Libellé | Facultatif, par exemple le titre du spectacle. |
| Base | `Cachet` ou `Heures`. Vide, la date est en heures si leur nombre est indiqué, sinon c'est un cachet. |
| Heures | Par exemple `7,5`. Obligatoires hors de l'annexe 10. Pour un cachet, laisser vide ou écrire 12. |
| Répétition | `Oui` ou `Non`, en annexe 10 seulement. |
| Annexe | `10`, `8`, `Enseignement` ou `Régime général`. Vide, c'est l'annexe par défaut choisie dans la page. |
| Brut | En euros, par exemple `150,50`. |
| Payé le | Jour du paiement du contrat, vide s'il reste à payer. Le même sur toutes les lignes d'un contrat. |
| Début du contrat, Fin du contrat | Les deux, ou aucun des deux. |
| Statut | `Signé` ou `En attente de signature`. Vide, c'est le statut par défaut choisi dans la page. |

- **Les lignes de mêmes employeur, libellé, annexe, début et fin forment un seul contrat.** Sans début ni fin, le contrat dure le jour de la date.
- Pour deux cachets le même jour, écrire deux lignes.
- Quand des heures couvrent plusieurs jours, indiquer le début et la fin du contrat.
- Les colonnes d'un autre nom sont ignorées, et signalées.
- Un import contient au plus 5 000 dates et 1 000 contrats.

## Vérifier avant d'importer

- **Une erreur bloque tout l'import** : elle est affichée avec le numéro de sa ligne. La corriger dans le tableau, puis vérifier à nouveau.
- Un employeur est reconnu par son nom, sans tenir compte des majuscules ni des accents. Pour un nom inconnu, choisir entre créer l'employeur, sans numéro SIRET, et l'associer à un employeur existant.
- Un contrat est signalé « Peut-être déjà saisi » et décoché quand l'une de ses dates existe déjà chez le même employeur. Le cocher pour l'importer quand même.
