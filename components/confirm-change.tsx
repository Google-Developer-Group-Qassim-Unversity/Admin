"use client";

import { useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Asks before a change that takes effect at once, and stays open until the
 * server has answered. `action` is the verb on its button; `danger` when the
 * change takes something away from someone.
 */
export function ConfirmChange({
  title,
  description,
  action,
  danger = false,
  pending,
  error,
  disabled = false,
  onConfirm,
  onClose,
}: {
  title: string;
  description?: string;
  action?: string;
  danger?: boolean;
  pending: boolean;
  error?: string;
  disabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("common.actions");
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto wrap-anywhere" {...(description ? {} : { "aria-describedby": undefined })}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-red-ink text-sm">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose} disabled={pending}>
            {t("cancel")}
          </AlertDialogCancel>
          <Button
            variant={danger ? "danger" : "default"}
            onClick={(event) => {
              // The second half of a double click comes before `pending` does.
              if (event.detail < 2) onConfirm();
            }}
            loading={pending}
            disabled={pending || disabled || !!error}
          >
            {action ?? t("confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
