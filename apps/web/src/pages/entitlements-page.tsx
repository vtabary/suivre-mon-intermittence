import {
  CATCH_UP_HOURS,
  CATCH_UP_OPENINGS,
  EXTENSION_DAYS,
  EXTENSION_HOURS,
  REFERENCE_PERIOD_DAYS,
  REQUIRED_HOURS,
  trainingCap,
} from '@smi/rules';
import type { Entitlement } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { Outlet } from 'react-router';
import { ButtonLink } from '@/components/button-link';
import { DeletionButton } from '@/components/deletion-button';
import { FormError } from '@/components/form';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { annexeLabels, contractsPage } from '@/lib/contracts';
import { formatPeriod, today } from '@/lib/date';
import {
  currentEntitlement,
  deleteEntitlement,
  entitlementsPath,
  entitlementsQuery,
} from '@/lib/entitlements';
import { formatCents } from '@/lib/number';

export function EntitlementsPage() {
  const { data: entitlements, error } = useQuery(entitlementsQuery);
  const current = entitlements && currentEntitlement(entitlements, today());
  return (
    <Page title="Droits" parent={contractsPage}>
      <div className="grid gap-6">
        <p className="text-sm text-muted-foreground">
          Saisissez votre droit en cours, tel que France Travail vous l’a notifié : il fixe votre
          date anniversaire, et ses heures ne peuvent pas servir une seconde fois. Les droits des
          dix dernières années sont utiles aussi : cinq ouvertures donnent l’ancienneté exigée par
          la clause de rattrapage.
        </p>
        <ButtonLink
          size="lg"
          className="justify-self-start"
          to={`${entitlementsPath}/nouveau`}
          preventScrollReset
        >
          <PlusIcon />
          Ajouter un droit
        </ButtonLink>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Vos droits</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {error && <FormError>{describeError(error)}</FormError>}
            {entitlements?.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucun droit pour le moment.</p>
            )}
            {entitlements && entitlements.length > 0 && (
              <ul aria-label="Vos droits" className="divide-y">
                {entitlements.map((entitlement) => (
                  <EntitlementItem
                    key={entitlement.id}
                    entitlement={entitlement}
                    isCurrent={entitlement === current}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <EntitlementRules />
      </div>
      <Outlet />
    </Page>
  );
}

/** Rules that decide what happens at the anniversary. Folded at first, as they never change. */
function EntitlementRules() {
  return (
    <Card>
      <CardContent>
        <Accordion>
          <AccordionItem>
            <AccordionTrigger className="min-h-11 items-center py-0 text-base font-semibold">
              Comment ça fonctionne
            </AccordionTrigger>
            <AccordionContent className="grid gap-4 pt-2 pb-0">
              <ul className="grid list-disc gap-3 pl-5">
                <li>
                  <strong>Ouvrir un droit</strong> demande {REQUIRED_HOURS} h sur les{' '}
                  {REFERENCE_PERIOD_DAYS} jours qui se terminent à la fin de votre dernier contrat
                  d’annexe 8 ou 10. Une maladie entre deux contrats allonge cette période d’autant.
                </li>
                <li>
                  <strong>À la date anniversaire</strong>, France Travail réexamine votre situation
                  le lendemain. Si un contrat d’annexe 8 ou 10 est en cours ce jour-là, l’examen
                  attend le premier jour sans contrat.
                </li>
                <li>
                  <strong>Les heures ne servent qu’une fois :</strong> celles faites jusqu’à la fin
                  de contrat retenue ne comptent plus pour le droit suivant.
                </li>
                <li>
                  <strong>S’il manque des heures</strong>, la période peut s’allonger, sans remonter
                  avant le droit précédent : {EXTENSION_HOURS} h de plus sont exigées par tranche de{' '}
                  {EXTENSION_DAYS} jours, par exemple {REQUIRED_HOURS + EXTENSION_HOURS} h sur{' '}
                  {REFERENCE_PERIOD_DAYS + EXTENSION_DAYS} jours.
                </li>
                <li>
                  <strong>La clause de rattrapage</strong> peut être demandée de {CATCH_UP_HOURS} à{' '}
                  {REQUIRED_HOURS - 1} h : vous êtes indemnisé six mois au plus, le temps de
                  compléter vos heures. Il faut aussi {CATCH_UP_OPENINGS} droits ouverts, ou 2 535
                  h, en dix ans. Les formations y comptent pour {trainingCap(CATCH_UP_HOURS)} h au
                  plus, enseignement compris.
                </li>
              </ul>
              <p className="text-muted-foreground">
                Informations données à titre indicatif : seul France Travail fait foi.
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}

const formatDate = (date: string) => formatPeriod(date, date);

interface EntitlementItemProps {
  entitlement: Entitlement;
  isCurrent: boolean;
}

function EntitlementItem({ entitlement, isCurrent }: EntitlementItemProps) {
  const client = useQueryClient();
  const { annexe, contractEndDate, anniversaryDate, dailyAllowanceCents } = entitlement;
  const name = `${annexeLabels[annexe]}, fin de contrat le ${formatDate(contractEndDate)}`;
  return (
    <li className="flex min-h-16 flex-wrap items-center justify-between gap-4 py-2">
      <div className="grid min-w-0 gap-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          Date anniversaire : {formatDate(anniversaryDate)}
          {isCurrent && <Badge>En cours</Badge>}
        </p>
        <p className="text-sm text-muted-foreground">{name}</p>
        {dailyAllowanceCents !== null && (
          <p className="text-sm text-muted-foreground">
            {formatCents(dailyAllowanceCents)} brut par jour
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink
          variant="outline"
          size="lg"
          to={`${entitlementsPath}/${entitlement.id}`}
          preventScrollReset
          aria-label={`Modifier : ${name}`}
        >
          <PencilIcon />
          Modifier
        </ButtonLink>
        <DeletionButton
          label="Supprimer le droit"
          shortLabel="Supprimer"
          description={`${name} : ce droit sera supprimé définitivement.`}
          onDelete={() => deleteEntitlement(entitlement.id)}
          onDeleted={() => client.invalidateQueries({ queryKey: entitlementsQuery.queryKey })}
        />
      </div>
    </li>
  );
}
