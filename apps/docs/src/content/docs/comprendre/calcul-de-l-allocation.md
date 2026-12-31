---
title: Calcul de l'allocation
description: Comment l’application estime l’allocation journalière en annexe 8 ou 10, et ses limites.
---

L'application estime l'allocation journalière du prochain droit à partir des contrats, des absences et du [profil](/docs/utiliser/profil-et-employeurs/). Le résultat est sur l'[accueil](/docs/utiliser/accueil/), et « Voir le calcul de l'allocation » en montre chaque étape.

:::caution[Calculs à titre indicatif]
Les résultats ne sont pas validés par les services de France Travail, qui seul fait foi.
:::

## Ce qui est pris en compte

La période est celle de la [recherche des heures](/docs/comprendre/calcul-des-heures/), dates prévues comprises, signées ou non.

- **Le salaire de référence** est le brut des contrats d'annexe 8 et 10 terminés dans la période, avant abattement pour frais professionnels. L'enseignement n'en fait pas partie. **Une date sans brut compte pour 0 €** : l'accueil indique combien il en reste à compléter.
- Le brut de chaque contrat est limité au plafond des cotisations chômage : 526,68 € par jour de contrat en 2026, ou 16 020 € pour un mois entier.
- Les jours de maternité, d'adoption ou d'affection de longue durée hors contrat sont retirés de la moyenne : 8 000 € sur 365 jours, dont 120 de maternité, donnent 8 000 ÷ (365 − 120) × 365 = 11 918,36 €.
- **Les heures** sont celles du travail et des absences, après les plafonds mensuels. L'enseignement et les formations aident à ouvrir le droit, mais n'augmentent pas l'allocation.

## L'allocation de base

Elle additionne trois parties, calculées à partir de l'« allocation journalière minimale » de 31,96 €. Malgré son nom, ce n'est pas un montant garanti.

| | Annexe 8 | Annexe 10 |
|---|---|---|
| A, selon le salaire | 31,96 € × (42 % jusqu'à 14 400 € + 5 % au-delà) ÷ 5 000 | 31,96 € × (36 % jusqu'à 13 700 € + 5 % au-delà) ÷ 5 000 |
| B, selon les heures | 31,96 € × (26 % jusqu'à 720 h + 8 % au-delà) ÷ 507 | 31,96 € × (26 % jusqu'à 690 h + 8 % au-delà) ÷ 507 |
| C, part fixe | 31,96 € × 0,4 | 31,96 € × 0,7 |
| Plancher | 38 € | 44 € |

- Par exemple, 800 h et 18 000 € en annexe 8 donnent 39,80 + 12,20 + 12,78 = 64,78 €.
- Le plafond est de 34,4 % du plafond journalier des cotisations : 181,18 € en 2026, 184,35 € en 2027.
- Quand la période de recherche est allongée, A est divisé par les heures exigées × le SMIC horaire, et B par les heures exigées.

## Du brut au net

1. **La retraite complémentaire** retient 0,93 % du salaire journalier moyen, pour des journées de 8 h en annexe 8 et de 10 h en annexe 10. Elle ne peut pas faire descendre l'allocation sous 31,96 €. Ce qui reste est l'allocation brute.
2. **La CSG** (6,2 %, 3,8 % ou exonération, selon le profil) et **la CRDS** (0,5 %) portent sur 98,25 % de l'allocation brute.
3. **Le régime local d'Alsace-Moselle** retient 1,30 % de la même somme, si le profil l'indique.

La CSG, la CRDS et le régime local ne peuvent pas faire descendre l'allocation sous le SMIC journalier : 63 € depuis le 1er décembre 2026. Ils sont réduits ou supprimés s'il le faut. Une exonération de CSG vaut aussi pour les deux autres.

Le net est donné avant impôt sur le revenu, par jour indemnisé. Le nombre de jours indemnisés dépend du travail du mois : voir l'[allocation mensuelle](/docs/comprendre/allocation-mensuelle/).

## Les jours non indemnisés au début du droit

Trois retenues s'appliquent, dans cet ordre, aux jours qui auraient été indemnisés.

1. **Le délai d'attente** : 7 jours à chaque ouverture de droit, sans dépasser 7 jours sur douze mois. Après un droit précédent, il ne s'applique pas si celui de ce droit a commencé moins de douze mois avant : l'application, qui ne connaît pas ce jour, affiche « 7 jours au plus ».
2. **La franchise congés payés** : jours travaillés en annexes 8 et 10 × 2,5 ÷ 24, arrondi à l'entier inférieur, 30 jours au plus. Elle retire 2 jours par mois jusqu'à 24 jours en tout, 3 jours par mois au-delà. Par exemple, 176 jours travaillés donnent 18 jours, soit 2 jours par mois pendant 9 mois.
3. **La franchise salaires** : (salaires de la période ÷ SMIC mensuel) × (salaire journalier moyen ÷ 3 SMIC journaliers) − 27, arrondi à l'entier inférieur. Elle est souvent nulle. Les salaires sont tous les bruts de la période, y compris l'enseignement et le régime général. Le SMIC est celui du dernier jour de la période.

La franchise salaires est répartie sur les mois civils du droit, 8 au plus, en arrondissant à l'entier supérieur : 32 jours donnent 4 jours par mois pendant 8 mois. Si le droit ne dure que 6 mois, ce sont 6 jours par mois pendant 5 mois, puis 2 jours.

Ce qui ne peut pas être retiré un mois, parce qu'on travaille, passe au mois suivant. S'il en reste à la date anniversaire, France Travail demande le remboursement des jours correspondants.

**Les jours travaillés sont estimés.** Chaque date d'un contrat compte pour un jour. Des heures saisies sur une seule date pour plusieurs jours sont divisées par 8 en annexe 8, par 10 en annexe 10, sans dépasser la durée du contrat. France Travail utilise les jours indiqués sur les attestations d'employeur (AEM).

Quand la notification est arrivée, ses franchises se saisissent avec le [droit](/docs/utiliser/droits/).

## Limites

- Tant que les heures exigées ne sont pas atteintes, aucun droit ne s'ouvre : l'estimation montre seulement ce que donneraient les dates déjà saisies.
- Des centimes d'écart sont possibles. L'application ignore les fractions de centime des parties A, B et C, comme le guide de France Travail, alors que l'Unédic les arrondit.
- L'Unédic n'a pas encore publié le plafond de 184,35 € ni le seuil de 63 €. L'application les déduit du plafond de la sécurité sociale de 2027 et du SMIC de décembre 2026, avec les règles qui donnent les montants des années précédentes.
- Le guide de France Travail indique encore 1,50 % pour le régime local d'Alsace-Moselle. Le taux retenu est celui de la circulaire Unédic du 1er septembre 2026.
- À partir de 2028, les derniers montants connus sont utilisés, et l'application le signale.
- À égalité d'heures entre les annexes 8 et 10, le calcul est celui de l'annexe qui retient le moins d'heures.
- Le plafond des cotisations n'est appliqué qu'à chaque contrat, et non au total de tous les employeurs, qui dépasse 190 000 € par an.
- Les pensions d'invalidité et de retraite, qui peuvent être déduites, ne sont pas prises en compte, ni les règles propres à Mayotte.
- À 24 jours exactement, la franchise congés payés est de 2 jours par mois selon le guide de France Travail et de 3 selon l'Unédic. L'application suit le guide, plus récent.
- Le différé dû à des indemnités de rupture supérieures au minimum légal, rare en CDD d'usage, n'est pas calculé.
- Pendant une clause de rattrapage, les franchises sont de 2 jours par mois chacune : l'application ne le calcule pas.

## Sources

- [guide France Travail](https://www.francetravail.fr/files/live/sites/PE/files/fichiers-en-telechargement/fichiers-en-telechargement---dem/GUIDE-INTERMITTENT.pdf), pages 10 à 15
- [circulaire Unédic 2018-04](https://www.unedic.org/ged/documents/circulars/pdf/PRE-CIRC-Circulaire%202018-04%20du%207%20f%C3%A9vrier%202018.pdf), fiche 1, points 2.7 et 2.8
- [circulaire Unédic 2026-06](https://s3.eusc-de-east-1.amazonaws.eu/unedic-eks-prod-jobs/unedic/circulars/PRE-CIRC-Circulaire_n2026-06_du_1er_septembre_2026.pdf), fiche 2, point 7
- [paramètres utiles de l'Unédic, juillet 2026](https://s3.eusc-de-east-1.amazonaws.eu/unedic-eks-prod-cms/2026/07/15/unedic_parametres_utiles_juillet2026-vf_uid_6a5757953d941.pdf)
