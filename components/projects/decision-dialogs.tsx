"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDeleteProject } from "@/hooks/use-projects";
import type { AdminProject } from "@/lib/api-types";
import { errorMessage } from "@/lib/api/errors";
import { isolate } from "@/lib/format";

const MIN_REASON = 3;
const MAX_REASON = 2000;

/** Approve, or send back with a reason. Both email people, so both ask first. */
export function DecisionDialog({
  kind,
  project,
  busy,
  onClose,
  onApprove,
  onReject,
}: {
  kind: "approve" | "reject" | null;
  project: AdminProject;
  busy: boolean;
  onClose: () => void;
  onApprove: () => void;
  onReject: (reason: string) => void;
}) {
  const t = useTranslations("projects");
  const tc = useTranslations("common.actions");
  const [reason, setReason] = React.useState("");
  // Keeps the words in place while the dialog closes.
  const [shown, setShown] = React.useState<"approve" | "reject">("approve");
  if (kind && kind !== shown) setShown(kind);
  const tooShort = shown === "reject" && reason.trim().length < MIN_REASON;

  return (
    <Dialog open={kind !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (shown === "approve") onApprove();
            else if (!tooShort) onReject(reason.trim());
          }}
        >
          <DialogHeader>
            <DialogTitle>{t(`${shown}Dialog.title`)}</DialogTitle>
            <DialogDescription>
              {shown === "approve"
                ? t("approveDialog.body", { name: isolate(project.name), team: project.teammates.length })
                : t("rejectDialog.body", { owner: isolate(project.owner.name) })}
            </DialogDescription>
          </DialogHeader>
          {shown === "reject" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="reason">{t("rejectDialog.reason")}</Label>
              <Textarea
                id="reason"
                dir="auto"
                autoFocus
                required
                rows={5}
                maxLength={MAX_REASON}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t("rejectDialog.placeholder")}
                disabled={busy}
              />
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={busy || tooShort}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              {t(shown)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteProjectDialog({
  project,
  open,
  onOpenChange,
  onDeleted,
}: {
  project: AdminProject;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const t = useTranslations("projects");
  const tc = useTranslations("common.actions");
  const remove = useDeleteProject(project.id);
  return (
    <AlertDialog open={open} onOpenChange={(next) => !remove.isPending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("deleteDialog.title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("deleteDialog.body", { name: isolate(project.name) })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>{tc("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={remove.isPending}
            onClick={(event) => {
              event.preventDefault();
              remove.mutate(undefined, {
                onSuccess: () => {
                  toast.success(t("deleted"));
                  onDeleted();
                },
                onError: (error) => toast.error(errorMessage(error, t("saveFailed"))),
              });
            }}
          >
            {remove.isPending ? <Loader2 className="animate-spin" /> : null}
            {t("delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
