import type { Entitlement } from '@smi/schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DeletionButton } from '@/components/deletion-button';
import { EntitlementForm } from '@/components/entitlement-form';
import { FormError } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/layout/page';
import { describeError } from '@/lib/api';
import { annexeLabels } from '@/lib/contracts';
import { formatPeriod, today } from '@/lib/date';
import { currentEntitlement, deleteEntitlement, entitlementsQuery } from '@/lib/entitlements';
import { formatCents } from '@/lib/number';

export function EntitlementsPage() {
  const { data: entitlements, error } = useQuery(entitlementsQuery);
  const current = entitlements && currentEntitlement(entitlements, today());
  return (
    <Page title="Droits">
      <div className="grid gap-6">
        <p className="text-sm text-muted-foreground">
          Saisissez votre droit en cours, tel que France Travail vous l’a notifié : il fixe votre
          date anniversaire, et ses heures ne peuvent pas servir une seconde fois. Les droits des
          dix dernières années sont utiles aussi : cinq ouvertures donnent l’ancienneté exigée par
          la clause de rattrapage.
        </p>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Ajouter un droit</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EntitlementForm />
          </CardContent>
        </Card>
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
      </div>
    </Page>
  );
}

const formatDate = (date: string) => formatPeriod(date, date);

interface EntitlementItemProps {
  entitlement: Entitlement;
  isCurrent: boolean;
}

function EntitlementItem({ entitlement, isCurrent }: EntitlementItemProps) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  if (editing) {
    const close = () => {
      setEditing(false);
    };
    return (
      <li className="py-4">
        <EntitlementForm entitlement={entitlement} onSaved={close} onCancel={close} />
      </li>
    );
  }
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
        <Button
          variant="outline"
          size="lg"
          aria-label={`Modifier : ${name}`}
          onClick={() => {
            setEditing(true);
          }}
        >
          Modifier
        </Button>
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
