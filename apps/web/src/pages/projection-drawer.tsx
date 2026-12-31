import { addDays, LAST_KNOWN_YEAR, WAITING_PERIOD_DAYS, type Projection } from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { FormDrawer } from '@/components/form-drawer';
import { FormError } from '@/components/form';
import { GeneralProjectionDetail } from '@/components/general-projection';
import { Hint } from '@/components/hint';
import { MonthList } from '@/components/month-list';
import { ProjectedMonthDetail } from '@/components/projected-month';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { forecastGeneral, projectGeneral } from '@/lib/general-end';
import { formatCents } from '@/lib/number';
import { formatDate, progressDisclaimer } from '@/lib/progress';
import { describeLeft, projectCurrent } from '@/lib/projection';
import { useProgress } from '@/lib/use-progress';

/** Shows what each month of the current rights should pay, over the page that opened it. */
export function ProjectionDrawer({ parent }: { parent: string }) {
  const { data, error } = useProgress();
  const projection = data && projectCurrent(data);
  const general = data && projectGeneral(data);
  const forecast = data && forecastGeneral(data, data.latest);
  return (
    <FormDrawer title="Allocation mois par mois" parent={parent}>
      {() =>
        data ? (
          projection && data.latest ? (
            <Detail projection={projection} entitlement={data.latest} today={data.today} />
          ) : general && forecast && data.latest ? (
            <GeneralProjectionDetail
              projection={general}
              entitlement={data.latest}
              end={forecast.end}
              today={data.today}
            />
          ) : (
            <p>
              Saisissez votre droit en cours, avec son allocation journalière, pour estimer chaque
              mois.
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
      <MonthList
        months={projection.months}
        today={today}
        renderDetail={(month) => (
          <ProjectedMonthDetail
            month={month}
            annexe={entitlement.annexe === '8' ? 8 : 10}
            dailyCents={dailyCents}
          />
        )}
      />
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
