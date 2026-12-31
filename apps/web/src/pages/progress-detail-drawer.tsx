import {
  ABSENCE_DAY_HOURS,
  DAILY_CACHET_HOURS,
  type CappedHours,
  type RightsSearch,
} from '@smi/rules';
import type { ReactNode } from 'react';
import { FormDrawer } from '@/components/form-drawer';
import { FormError } from '@/components/form';
import { Hint } from '@/components/hint';
import { Loading } from '@/layout/loading';
import { describeError } from '@/lib/api';
import { annexeLabels } from '@/lib/contracts';
import { formatMonth, formatPeriod } from '@/lib/date';
import { plural } from '@/lib/payments';
import { explainMonth, explainPeriod, formatHours, progressDisclaimer } from '@/lib/progress';
import { useProgress } from '@/lib/use-progress';

/** Shows how the hours are counted, month by month, over the home page. */
export function ProgressDetailDrawer() {
  const { data, error } = useProgress();
  return (
    <FormDrawer title="Détail du calcul" parent="/">
      {() =>
        data ? (
          data.progress.search ? (
            <Detail
              search={data.progress.search}
              openings={[...data.career.openings, ...(data.career.generalOpenings ?? [])]}
              isAgeKnown={data.career.birthDate !== null}
            />
          ) : (
            <p>Aucun contrat d’annexe 8 ou 10 ne peut encore ouvrir ce droit.</p>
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
  search: RightsSearch;
  openings: string[];
  isAgeKnown: boolean;
}

function Detail({ search, openings, isAgeKnown }: DetailProps) {
  const { period, count } = search;
  const { months, teaching, training, absences, annexe, capAnnexe } = count;
  return (
    <div className="grid gap-4 text-sm">
      <p className="text-muted-foreground">
        Période de recherche : {formatPeriod(period.start, period.end)}, dates prévues comprises,
        signées ou non.
      </p>
      <div className="grid gap-1">
        {explainPeriod(search, openings).map((line) => (
          <Hint key={line}>{line}</Hint>
        ))}
      </div>
      <ul aria-label="Détail des heures" className="divide-y text-sm">
        {months.map((month) => (
          <DetailItem
            key={month.month}
            name={formatMonth(month.month)}
            hours={month.hours}
            detail={`${formatHours(month.workedHours)} saisies · plafond ${formatHours(month.cap)}`}
          >
            {explainMonth(month, period, count).map((line) => (
              <Hint key={line}>{line}</Hint>
            ))}
          </DetailItem>
        ))}
        <CappedItem name="Enseignement" value={teaching}>
          {!isAgeKnown && (
            <Hint>
              Le plafond dépend de votre âge : indiquez votre date de naissance dans les réglages.
            </Hint>
          )}
        </CappedItem>
        <CappedItem name="Formations" value={training}>
          <Hint>
            Plafond : deux tiers des heures exigées, moins les heures d’enseignement retenues.
          </Hint>
        </CappedItem>
        {absences.days > 0 && (
          <DetailItem
            name="Absences"
            hours={absences.hours}
            detail={`${plural(absences.days, 'jour', 'jours')} × ${String(ABSENCE_DAY_HOURS)} h`}
          />
        )}
        <li className="flex justify-between gap-4 pt-3 font-medium">
          <span>Total retenu</span>
          <span>{formatHours(count.hours)}</span>
        </li>
      </ul>
      {months.length > 0 && (
        <Hint>
          {annexe === null
            ? `Les annexes 8 et 10 comptent autant d’heures : la règle ne dit pas laquelle retenir. Le total le plus bas est affiché, avec les plafonds de l’annexe ${String(capAnnexe)}.`
            : `Plafonds mensuels : ceux de l’${annexeLabels[capAnnexe === 10 ? '10' : '8'].replace('Annexe', 'annexe')}, qui compte le plus d’heures. Ils s’appliquent à toutes les heures des annexes 8 et 10.`}{' '}
          Un cachet compte pour {DAILY_CACHET_HOURS} h. Des heures qui couvrent plusieurs jours
          comptent toutes à leur premier jour.
        </Hint>
      )}
      <p className="text-muted-foreground">{progressDisclaimer}</p>
    </div>
  );
}

interface DetailItemProps {
  name: string;
  hours: number;
  detail: string;
  children?: ReactNode;
}

function DetailItem({ name, hours, detail, children }: DetailItemProps) {
  return (
    <li className="grid gap-1 py-3 first:pt-0">
      <p className="flex justify-between gap-4 font-medium">
        <span className="first-letter:uppercase">{name}</span>
        <span>{formatHours(hours)}</span>
      </p>
      <p className="text-muted-foreground">{detail}</p>
      {children}
    </li>
  );
}

interface CappedItemProps {
  name: string;
  value: CappedHours;
  children: ReactNode;
}

/** Only shown when there is something to count. */
function CappedItem({ name, value: { declaredHours, cap, hours }, children }: CappedItemProps) {
  if (declaredHours === 0) return null;
  return (
    <DetailItem
      name={name}
      hours={hours}
      detail={`${formatHours(declaredHours)} saisies · plafond ${formatHours(cap)}`}
    >
      {children}
    </DetailItem>
  );
}
