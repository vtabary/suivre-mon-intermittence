---
title: Droit d'option
description: Comment l’application cherche le jour où renoncer au chômage du régime général pour un droit d’annexe 8 ou 10.
---

Le droit d'option permet de renoncer à un droit au chômage du régime général pour ouvrir un droit en annexe 8 ou 10. L'application cherche le premier jour où il peut être demandé, une fois le [droit au chômage](/docs/utiliser/droits/) saisi.

:::caution[Calculs à titre indicatif]
Les résultats ne sont pas validés par les services de France Travail, qui seul fait foi. Le choix est définitif.
:::

## Les heures

Il faut 507 h en annexes 8 et 10, comptées comme pour [un droit ordinaire](/docs/comprendre/calcul-des-heures/), avec deux différences :

- la période ne remonte pas avant la fin de contrat retenue pour le droit au chômage ;
- elle ne s'allonge pas par tranches de 30 jours.

## Le montant

Une de ces deux conditions suffit :

- l'allocation du régime général ne dépasse pas 20 € brut par jour ;
- le nouveau droit vaut au moins 30 % de plus que ce qu'il reste au régime général.

| Montant | Calcul |
|---|---|
| Reste au régime général | jours restants le jour de la demande × allocation journalière brute |
| Nouveau droit | (365 − 7 jours d'attente − franchise congés payés − franchise salaires) × allocation journalière brute estimée |

Par exemple, avec 100 jours restants à 30 €, il reste 3 000 € : le nouveau droit doit valoir au moins 3 900 €. L'allocation et les franchises du nouveau droit sont [estimées](/docs/comprendre/calcul-de-l-allocation/) à partir des dates et des bruts saisis.

## La date

L'application cherche, à partir d'aujourd'hui, le premier jour où les heures et le montant suffisent. Les heures n'augmentent qu'au lendemain d'une fin de contrat d'annexe 8 ou 10. Le reste à toucher, lui, baisse avec les jours versés : le montant peut donc devenir suffisant entre deux contrats. S'il ne l'est jamais, le droit d'option est annoncé comme insuffisant pour l'instant.

L'indemnisation en annexe 8 ou 10 part de la demande : attendre après cette date retarde le nouveau droit.

## La fin du droit au chômage

Elle est estimée à partir des jours restants et de leur date.

- Un mois complet verse 30 jours, qu'il en ait 28, 30 ou 31. Sans travailler, 204 jours au 31 décembre 2026 mènent donc au 24 juillet 2027.
- Chaque mois travaillé, 70 % des salaires bruts sont déduits de l'allocation du mois. Le reste, divisé par l'allocation journalière et arrondi, donne les jours versés. Par exemple, avec 57 € par jour et 2 100 € de salaire : (30 × 57 − 0,7 × 2 100) ÷ 57 = 4 jours versés.
- Les jours non versés ne sont pas perdus : ils repoussent la fin de droits.
- Toutes les dates saisies après celle des jours restants comptent, quel que soit leur régime, faites ou prévues, signées ou non.

La même règle donne les jours restants un jour donné : ceux qui ont été saisis, moins les jours versés depuis. Elle donne aussi l'[allocation de chaque mois](/docs/comprendre/allocation-mensuelle/#le-droit-au-chômage).

## Limites

- Les jours restants sont estimés à partir de ceux que vous avez saisis : une erreur s'accumule tant qu'ils ne sont pas corrigés.
- Une date sans brut compte pour 0 € et fait baisser le nouveau droit estimé.
- La fin de droits ignore le plafond qui limite le total des salaires et de l'allocation à l'ancien salaire mensuel, que l'application ne connaît pas, ainsi que les arrêts maladie. Elle peut donc être plus tardive.
- Le délai d'attente est compté pour 7 jours, son maximum.
- L'application ne dit pas s'il est avantageux d'opter : elle vérifie seulement si la demande est possible.

## Sources

- [circulaire Unédic 2025-03](https://www.unedic.org/storage/uploads/2025/04/08/PRE-CIRC-Circulaire_n_2025-03_du_1er_avril_2025_uid_67f53cc00a07f.pdf), pour les 30 jours par mois et la déduction des salaires (fiche 7)
- [France Travail, le droit d'option](https://www.francetravail.fr/spectacle/spectacle--intermittents/spectacle-droit-d-option.html)
- [SNAM-CGT, assurance chômage](https://www.snam-cgt.org/droits-sociaux/assurance-chomage/), pour le détail du calcul
