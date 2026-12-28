---
title: Calcul des heures
description: Comment l’application compte les heures vers les 507 exigées, et ses limites.
---

L'application cherche si les heures saisies suffisent pour ouvrir un droit en annexe 8 ou 10 : il en faut 507 sur 365 jours.

:::caution[Calculs à titre indicatif]
Les résultats ne sont pas validés par les services de France Travail, qui seul fait foi.
:::

## La période de recherche

- Elle couvre les 365 jours qui se terminent à une fin de contrat, ce jour compris.
- Les jours de maladie entre deux contrats sont sautés : la période commence plus tôt d'autant.
- Les heures sont cherchées à partir de la dernière fin de contrat, puis des précédentes, dans les 12 mois.
- Après un premier droit, la période peut s'allonger par tranches de 30 jours, contre 42 h de plus à chaque fois, sans remonter avant le droit précédent.

## Les heures retenues

- Un cachet compte pour 12 h.
- L'enseignement, les formations et les absences ont leurs propres limites : voir [Absences et formations](/suivre-mon-intermittence/docs/utiliser/absences-et-formations/).

### Plafonds mensuels

Les plafonds mensuels sont de 28 cachets (336 h) en annexe 10, et de 208 h en annexe 8, ou 250 h avec plusieurs employeurs dans le mois. Si la période ne couvre qu'une partie du mois, le plafond est divisé par 20,8 puis multiplié par le nombre de jours couverts, sans jamais dépasser 28 cachets en annexe 10.

## L'annexe du prochain droit

L'annexe retenue est celle qui compte le plus d'heures, chacune avec ses propres plafonds. L'enseignement, les formations et les absences ne la changent pas. À égalité, l'application ne tranche pas et donne le total le plus bas.

## La clause de rattrapage

Elle est signalée de 338 à 506 h, avec le nombre de droits ouverts en dix ans : il en faut cinq, ou 2 535 h sur la même durée.

## Limites

- Une saisie en heures compte entièrement à sa date, même si elle couvre plusieurs jours ou plusieurs mois.
- Un contrat qui se termine après la période n'est pas compté, sauf un contrat d'enseignement quand l'annexe 10 est retenue.
- Les heures d'une formation à cheval sur le début ou la fin de la période sont réparties également entre ses jours, faute de règle connue.
- Les absences s'ajoutent aux plafonds mensuels, les sources ne disant pas s'ils les concernent.
- Lors d'une réadmission, seules comptent les dates postérieures à la fin de contrat du droit précédent, même si leur contrat avait commencé avant.
- L'ancienneté exigée par la clause de rattrapage peut avoir déjà servi à une clause précédente, ou se prouver par 2 535 h en dix ans : l'application ne le vérifie pas.
- La recherche des 507 h pendant les six mois de rattrapage n'est pas gérée.

## Sources

- [guide France Travail](https://www.francetravail.fr/files/live/sites/PE/files/fichiers-en-telechargement/fichiers-en-telechargement---dem/GUIDE-INTERMITTENT.pdf)
- [circulaire Unédic 2018-04](https://www.unedic.org/ged/documents/circulars/pdf/PRE-CIRC-Circulaire%202018-04%20du%207%20f%C3%A9vrier%202018.pdf).
