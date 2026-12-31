import {
  CATCH_UP_HOURS,
  CATCH_UP_OPENINGS,
  DAILY_CACHET_HOURS,
  EXTENSION_DAYS,
  EXTENSION_HOURS,
  GENERAL_MONTH_DAYS,
  GENERAL_WAGE_SHARE,
  INCOME_CEILING_SHARE,
  OPTION_GAIN,
  OPTION_LOW_ALLOWANCE_CENTS,
  OPTION_RIGHTS_DAYS,
  PAID_LEAVE,
  REFERENCE_PERIOD_DAYS,
  REQUIRED_HOURS,
  SALARY_WAITING_MONTHS,
  trainingCap,
  WAITING_PERIOD_DAYS,
  workRules,
} from '@smi/rules';
import type { ReactNode } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { formatDecimal } from '@/lib/number';

/** Rules that decide what happens at the anniversary. Folded at first, as they never change. */
export function EntitlementRules() {
  return (
    <section aria-labelledby="rules">
      <h2 id="rules" className="mb-1.5 text-xl leading-tight font-bold">
        Comment ça fonctionne
      </h2>
      <Accordion multiple>
        <Rule title="Ouvrir un droit">
          Il faut {REQUIRED_HOURS} h sur les {REFERENCE_PERIOD_DAYS} jours qui se terminent à la fin
          de votre dernier contrat d’annexe 8 ou 10. Une maladie entre deux contrats allonge cette
          période d’autant.
        </Rule>
        <Rule title="À la date anniversaire">
          France Travail réexamine votre situation le lendemain. Si un contrat d’annexe 8 ou 10 est
          en cours ce jour-là, l’examen attend le premier jour sans contrat.
        </Rule>
        <Rule title="Les heures ne servent qu’une fois">
          Celles faites jusqu’à la fin de contrat retenue ne comptent plus pour le droit suivant.
        </Rule>
        <Rule title="S’il manque des heures">
          La période peut s’allonger, sans remonter avant le droit précédent : {EXTENSION_HOURS} h
          de plus sont exigées par tranche de {EXTENSION_DAYS} jours, par exemple{' '}
          {REQUIRED_HOURS + EXTENSION_HOURS} h sur {REFERENCE_PERIOD_DAYS + EXTENSION_DAYS} jours.
        </Rule>
        <Rule title="La clause de rattrapage">
          Elle peut être demandée de {CATCH_UP_HOURS} à {REQUIRED_HOURS - 1}&nbsp;h&nbsp;: vous êtes
          indemnisé six mois au plus, le temps de compléter vos heures. Il faut aussi{' '}
          {CATCH_UP_OPENINGS} droits ouverts, ou 2&nbsp;535&nbsp;h, en dix ans. Les formations y
          comptent pour {trainingCap(CATCH_UP_HOURS)} h au plus, enseignement compris.
        </Rule>
        <Rule title="La fin du droit au chômage">
          Elle est estimée à partir des jours restants que vous avez saisis. Un mois complet verse{' '}
          {GENERAL_MONTH_DAYS} jours, quelle que soit sa longueur. Chaque mois travaillé,{' '}
          {GENERAL_WAGE_SHARE * 100} % de vos salaires bruts sont déduits de l’allocation : les
          jours non versés ne sont pas perdus, ils repoussent la fin. Toutes vos dates comptent,
          faites ou prévues, signées ou non. « Voir l’allocation mois par mois » montre le calcul de
          chaque mois.
        </Rule>
        <Rule title="Le droit d’option : les conditions">
          Si vous touchez le chômage du régime général, vous pouvez y renoncer pour un droit
          d’annexe 8 ou 10. Il faut {REQUIRED_HOURS} h en annexes 8 et 10, sur douze mois au plus et
          après la fin de contrat de votre droit au chômage. Il faut aussi que votre allocation ne
          dépasse pas {OPTION_LOW_ALLOWANCE_CENTS / 100} € brut par jour, ou que le nouveau droit
          vaille au moins {Math.round((OPTION_GAIN - 1) * 100)} % de plus que ce qu’il vous restera
          à toucher.
        </Rule>
        <Rule title="Le droit d’option : le montant et la date">
          Le nouveau droit vaut son allocation journalière estimée, sur {OPTION_RIGHTS_DAYS} jours
          moins l’attente et les franchises. Le reste à toucher baisse avec les jours versés : la
          date annoncée est le premier jour où les heures et le montant suffisent, dates prévues
          comprises. L’indemnisation part de votre demande. Le choix est définitif : le reste de
          votre droit au chômage est perdu.
        </Rule>
        <Rule title="Le délai d’attente et les franchises">
          Ce sont des jours non indemnisés au début du droit : {WAITING_PERIOD_DAYS} jours d’attente
          au plus sur douze mois, puis la franchise congés payés ({PAID_LEAVE.monthlyBelow} ou{' '}
          {PAID_LEAVE.monthlyAbove} jours par mois, {PAID_LEAVE.maxDays} au plus en tout) et la
          franchise salaires, répartie sur les {SALARY_WAITING_MONTHS} premiers mois au plus. Seuls
          les jours qui auraient été indemnisés comptent : le reste passe au mois suivant.
        </Rule>
        <Rule title="Les mois travaillés">
          Chaque journée de travail ({workRules[8].dayHours} h en annexe 8, {workRules[10].dayHours}{' '}
          h en annexe 10, {DAILY_CACHET_HOURS} h par cachet) retire{' '}
          {formatDecimal(workRules[8].coefficient)} jour indemnisé en annexe 8,{' '}
          {formatDecimal(workRules[10].coefficient)} en annexe 10. Rien n’est versé à partir de{' '}
          {workRules[8].maxDays} ou {workRules[10].maxDays} journées dans le mois. Les salaires et
          l’allocation ne peuvent pas dépasser ensemble {formatDecimal(INCOME_CEILING_SHARE * 100)}{' '}
          % du plafond mensuel de la sécurité sociale.
        </Rule>
        <Rule title="Les absences et les formations">
          Tous les jours d’une absence comptent, week-ends compris, et un jour présent dans deux
          absences ne compte qu’une fois. Une maladie entre deux contrats n’ajoute pas d’heures. Les
          règles de chaque nature s’affichent quand vous la choisissez.
        </Rule>
      </Accordion>
      <p className="mt-3.5 text-[0.8125rem] text-muted-foreground">
        Informations données à titre indicatif : seul France Travail fait foi.
      </p>
    </section>
  );
}

function Rule({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AccordionItem className="border-b">
      <AccordionTrigger className="min-h-12 items-center py-0 text-[0.9375rem]">
        {title}
      </AccordionTrigger>
      <AccordionContent className="text-[0.9375rem] text-soft-foreground">
        <p>{children}</p>
      </AccordionContent>
    </AccordionItem>
  );
}
