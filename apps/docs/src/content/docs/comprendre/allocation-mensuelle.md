---
title: Allocation mensuelle
description: Comment l’application estime ce que verse chaque mois du droit en cours, et ses limites.
---

L'application estime l'allocation de chaque mois du droit en cours, à partir de son allocation journalière, des contrats et des absences. Le résultat est dans [« Droits et absences »](/docs/utiliser/droits/), avec « Voir l'allocation mois par mois ». Celui du mois en cours est aussi sur l'[accueil](/docs/utiliser/accueil/).

:::caution[Calculs à titre indicatif]
Les résultats ne sont pas validés par les services de France Travail, qui seul fait foi.
:::

Les règles qui suivent sont celles des annexes 8 et 10. Le [droit au chômage](#le-droit-au-chômage) du régime général a les siennes, plus bas.

## Ce qui est pris en compte

- L'allocation journalière brute et les franchises saisies avec le droit. Sans allocation, rien n'est estimé. Une franchise non renseignée compte pour 0 jour, et l'application le signale.
- Toutes les dates faites et prévues, signées ou non, quel que soit leur régime : annexes 8 et 10, enseignement et régime général. Un cachet compte pour 12 h.
- Les absences indemnisées par la sécurité sociale (maladie, maternité, adoption, accident du travail, affection de longue durée). Les formations ne retirent aucun jour.

## Les jours indemnisables

On part des jours du mois compris dans le droit, moins les jours d'absence. Le travail en retire ensuite une partie, selon l'annexe du droit.

| | Annexe 8 | Annexe 10 |
|---|---|---|
| Une journée de travail | 8 h | 10 h |
| Jours retirés | journées × 1,4 | journées × 1,3 |
| Rien n'est versé à partir de | 26 journées | 27 journées |

Le nombre de jours retirés est arrondi à l'entier inférieur. Par exemple, 3 cachets en annexe 10 font 36 h, soit 3,6 × 1,3 = 4,68 : 4 jours sont retirés.

## Le plafond de cumul

Les salaires bruts et l'allocation brute du mois ne peuvent pas dépasser ensemble 118 % du plafond mensuel de la sécurité sociale : 4 725,90 € en 2026, 4 808,50 € en 2027.

- Si les salaires l'atteignent à eux seuls, rien n'est versé.
- Si le total le dépasse, l'allocation est limitée à la différence. Le nombre de jours est cette différence divisée par l'allocation journalière, arrondi à l'entier supérieur.

Par exemple, en avril 2024, un technicien à 140 € par jour déclare 80 h et 4 000 € bruts. Le travail retire 10 × 1,4 = 14 jours : il en reste 16, soit 2 240 €. Avec les salaires, le total dépasse 4 559,52 €. L'allocation est donc de 4 559,52 − 4 000 = 559,52 €, soit 4 jours.

## Le délai d'attente et les franchises

Ils sont retirés des jours restants, dans cet ordre : délai d'attente, franchise congés payés du mois, franchise salaires du mois, puis ce que les mois précédents n'ont pas pu retirer. Leur calcul est dans [Calcul de l'allocation](/docs/comprendre/calcul-de-l-allocation/).

La répartition des franchises commence au premier mois qui a encore des jours à payer après le délai d'attente. S'il reste des franchises à la date anniversaire, l'application indique combien de jours France Travail pourrait demander de rembourser.

## Du brut au net

La CSG, la CRDS et le régime local d'Alsace-Moselle sont déduits selon le [profil](/docs/utiliser/profil-et-employeurs/). Le net est donné avant impôt sur le revenu. Le brut de la notification est supposé déjà diminué de la retraite complémentaire.

## Le droit au chômage

Pour un droit au chômage du régime général, ce sont les salaires, et non les heures, qui retirent des jours.

- Un mois complet donne 30 jours, qu'il en ait 28, 30 ou 31.
- 70 % des salaires bruts du mois sont déduits de l'allocation. Le reste, divisé par l'allocation journalière et arrondi au jour le plus proche, donne les jours indemnisés. Par exemple, avec 57 € par jour et 2 100 € de salaire : (30 × 57 − 0,7 × 2 100) ÷ 57 = 4 jours, soit 228 € brut.
- Les jours retirés restent dus : ils repoussent la [fin de droits](/docs/comprendre/droit-d-option/#la-fin-du-droit-au-chômage), et les mois s'arrêtent à cette fin estimée.
- Toutes les dates faites et prévues comptent, signées ou non, quel que soit leur régime. Une date sans brut compte pour 0 €.
- Le passage du brut au net est le même que pour les annexes 8 et 10.

Le premier mois affiché est le mois en cours, ou celui de la date des jours restants si elle est plus ancienne. Il est estimé en entier, jours déjà versés compris.

L'allocation peut être surestimée, car l'application ne tient pas compte :

- du plafond qui limite le total des salaires et de l'allocation à l'ancien salaire mensuel, qu'elle ne connaît pas ;
- des absences indemnisées par la sécurité sociale ;
- des jours d'attente au début du droit ;
- de la baisse de l'allocation après plusieurs mois, pour les allocations les plus élevées.

## Limites

Elles concernent les annexes 8 et 10.


- Le droit est compté à partir du lendemain de la fin de contrat retenue. S'il a commencé plus tard, par exemple à l'inscription ou après la date anniversaire du droit précédent, les premiers mois sont surestimés.
- Le délai d'attente est compté pour 7 jours, son maximum.
- Des heures saisies sur une seule date comptent toutes dans le mois de cette date, même si le contrat continue le mois suivant.
- Quand le plafond de cumul s'applique, le montant versé est la différence exacte, comme dans le guide de France Travail (559,52 €). L'exemple 27 de l'Unédic paie, lui, le nombre de jours arrondi, soit un peu plus.
- Une date sans brut compte pour 0 € : le plafond de cumul peut alors être atteint sans que l'application le voie.
- La clause de rattrapage, les activités non salariées et le différé dû à des indemnités de rupture ne sont pas pris en compte.
- Le versement réel dépend de l'actualisation et des attestations des employeurs.

## Sources

- [guide France Travail](https://www.francetravail.fr/files/live/sites/PE/files/fichiers-en-telechargement/fichiers-en-telechargement---dem/GUIDE-INTERMITTENT.pdf), pages 16 et 17
- [circulaire Unédic 2018-04](https://www.unedic.org/ged/documents/circulars/pdf/PRE-CIRC-Circulaire%202018-04%20du%207%20f%C3%A9vrier%202018.pdf), fiche 1, points 2.8.4 et 2.9
- [circulaire Unédic 2025-03](https://www.unedic.org/storage/uploads/2025/04/08/PRE-CIRC-Circulaire_n_2025-03_du_1er_avril_2025_uid_67f53cc00a07f.pdf), fiches 2 et 7, pour le droit au chômage
