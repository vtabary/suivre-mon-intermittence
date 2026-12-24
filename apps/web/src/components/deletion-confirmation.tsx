import type { ReactNode } from 'react';
import { FormError } from '@/components/form';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';

interface DeletionConfirmationProps {
  /** Tells what will be lost. */
  children: ReactNode;
  error: Error | null;
  isPending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks for a second click before a deletion, and explains why it failed. */
export function DeletionConfirmation({
  children,
  error,
  isPending,
  onConfirm,
  onCancel,
}: DeletionConfirmationProps) {
  return (
    <div className="grid gap-4">
      <p role="status" className="break-words">
        {children}
      </p>
      {error && <FormError>{describeError(error)}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button variant="destructive" size="lg" disabled={isPending} onClick={onConfirm}>
          Supprimer définitivement
        </Button>
        <Button variant="outline" size="lg" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </div>
  );
}
