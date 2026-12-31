import { addDays, LAST_KNOWN_YEAR, WAITING_PERIOD_DAYS, type Projection } from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { FormDrawer } from '@/components/form-drawer';
import { FormError } from '@/components/form';
import { Hint } from '@/components/hint';
import { ProjectedMonthDetail } from '@/components/projected-month';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { formatMonth } from '@/lib/date';
import { formatCents } from '@/lib/number';
import { formatDate, progressDisclaimer } from '@/lib/progress';
import { describeLeft, projectCurrent } from '@/lib/projection';
import { useProgress } from '@/lib/use-progress';
import { formatDays } from '@/lib/waiting';

/** Shows what each month of the current rights should pay, over the page that opened it. */
export function ProjectionDrawer({ parent }: { parent: string }) {
  const { data, error } = useProgress();
  const projection = data && projectCurrent(data);
  return (
    <FormDrawer title="Allocation mois par mois" parent={parent}>
      {() =>
        data ? (
          projection && data.latest ? (
            <Detail projection={projection} entitlement={data.latest} today={data.today} />
          ) : (
            <p>
              Saisissez votre droit en cours en annexe 8 ou 10, avec son allocation journalière,
              pour estimer chaque mois.
            </p>
          )
        ) : error ? (
          <FormError>{describeError(error)}</FormError>
        ) : (
          <Loading />
        )
      }
    </FormDrawer>
  );
}

interface DetailProps {
  projection: Projection;
  entitlement: Entitlement;
  today: string;
}

function Detail({ projection, entitlement, today }: DetailProps) {
  const { paidLeaveWaitingDays, salaryWaitingDays, anniversaryDate, contractEndDate } = entitlement;
  const dailyCents = entitlement.dailyAllowanceCents ?? 0;
  const left = describeLeft(projection);
  const isWaitingUnknown = paidLeaveWaitingDays === null || salaryWaitingDays === null;
  return (
    <div className="grid gap-5 text-sm">
      <p className="text-muted-foreground">
        Droit du {formatDate(addDays(contractEndDate, 1))} au {formatDate(anniversaryDate)}, à{' '}
        {formatCents(dailyCents)} brut par jour. Toutes vos dates faites et prévues comptent,
        signées ou non, quel que soit leur régime.
      </p>
      {isWaitingUnknown && (
        <p>
          Une franchise de ce droit n’est pas renseignée et compte pour 0 jour : les premiers mois
          sont peut-être surestimés. Elle s’ajoute avec « Modifier ce droit », dans « Droits et
          absences ».
        </p>
      )}
      <Accordion multiple defaultValue={[today.slice(0, 7)]}>
        {projection.months.map((month) => (
          <AccordionItem key={month.month} value={month.month}>
            <AccordionTrigger className="min-h-12 items-center gap-3 py-2">
              <span className="flex flex-1 flex-wrap justify-between gap-x-4">
                <span className="first-letter:uppercase">{formatMonth(month.month)}</span>
                <span>
                  <span className="font-normal text-muted-foreground">
                    {formatDays(month.paidDays)} ·{' '}
                  </span>
                  {formatCents(month.netCents)} net
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <ProjectedMonthDetail
                month={month}
                annexe={entitlement.annexe === '8' ? 8 : 10}
                dailyCents={dailyCents}
              />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      {left && <p>{left}</p>}
      {projection.isProjected && (
        <p>
          Les montants postérieurs à {LAST_KNOWN_YEAR} ne sont pas encore connus : les derniers
          publiés sont utilisés.
        </p>
      )}
      <div className="grid gap-1.5">
        <Hint>
          Le droit est compté à partir du lendemain de la fin de contrat retenue. S’il a commencé
          plus tard, par exemple à votre inscription ou après la date anniversaire du droit
          précédent, les premiers mois sont surestimés.
        </Hint>
        <Hint>
          Le délai d’attente est compté pour {WAITING_PERIOD_DAYS} jours, son maximum. Ce qu’un mois
          ne peut pas retirer, délai ou franchise, passe au suivant.
        </Hint>
        <Hint>
          Des heures qui couvrent plusieurs jours comptent toutes à leur première date, même si le
          contrat continue le mois suivant.
        </Hint>
        <Hint>
          Net avant impôt sur le revenu : la CSG, la CRDS et le régime local sont déduits selon vos
          réglages. Le brut de votre notification est supposé déjà diminué de la retraite
          complémentaire.
        </Hint>
        <Hint>
          Le versement réel dépend de votre actualisation et des attestations de vos employeurs. Il
          est provisoire tant qu’elles manquent.
        </Hint>
      </div>
      <p className="text-muted-foreground">{progressDisclaimer}</p>
    </div>
  );
}
