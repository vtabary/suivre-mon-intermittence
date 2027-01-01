import { useMutation } from '@tanstack/react-query';
import { Trash2Icon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { FormError } from '@/components/form';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { describeError } from '@/lib/api';

interface DeletionButtonProps {
  /** Names what is deleted, for example "Supprimer le contrat". Also the question asked. */
  label: string;
  /** Text of the button, when what surrounds it already tells what is deleted. */
  shortLabel?: string;
  /** Only shows a cross, for the rows of a list. */
  isCompact?: boolean;
  /** Tells what will be lost. */
  description: string;
  /** When it cannot be deleted. The page must tell why. */
  disabled?: boolean;
  onDelete: () => Promise<unknown>;
  /** Brings the page up to date. */
  onDeleted: () => Promise<unknown>;
}

/** Deletes something once confirmed in a dialog, which stays open to explain a refusal. */
export function DeletionButton({
  label,
  shortLabel = label,
  isCompact = false,
  description,
  disabled = false,
  onDelete,
  onDeleted,
}: DeletionButtonProps) {
  const [open, setOpen] = useState(false);
  const { mutate, reset, isPending, error } = useMutation({
    mutationFn: onDelete,
    onSuccess: async () => {
      await onDeleted();
      setOpen(false);
    },
  });
  return (
    <AlertDialog
      open={open}
      onOpenChange={(changed) => {
        // Closing would hide the result of a deletion that can no longer be cancelled.
        if (isPending) return;
        reset();
        setOpen(changed);
      }}
    >
      <AlertDialogTrigger
        disabled={disabled}
        render={
          isCompact ? (
            <Button
              type="button"
              variant="ghost"
              className="size-11 p-0 text-soft-foreground"
              aria-label={label}
            />
          ) : (
            <Button
              variant="destructive"
              size="lg"
              className="justify-self-start"
              aria-label={label}
            />
          )
        }
      >
        {isCompact ? <XIcon /> : <Trash2Icon />}
        {!isCompact && shortLabel}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>{label} ?</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        {error && <FormError>{describeError(error)}</FormError>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending} render={<Button variant="outline" size="lg" />}>
            Annuler
          </AlertDialogCancel>
          <Button
            variant="destructive"
            size="lg"
            disabled={isPending}
            onClick={() => {
              mutate();
            }}
          >
            <Trash2Icon />
            Supprimer
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
