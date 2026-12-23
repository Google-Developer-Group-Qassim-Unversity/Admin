"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Star, Trash2, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { MemberSelectDialog, type MemberOption } from "@/components/member-select-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRecommendMember, useRemoveRecommendation } from "@/hooks/use-recommendations";
import { useApi } from "@/lib/api/client";
import { ApiRequestError, errorMessage } from "@/lib/api/errors";
import type { EventRecommendation } from "@/lib/api-types";
import { normalizeRecommendationNote } from "@/lib/recommendations";

const MAX_NOTE_LENGTH = 300;

interface RecommendMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: number;
  /** When set, skips member picking (used from an applicant row on `/responses`). */
  fixedMember?: { id: number; name: string } | null;
  onRecommended?: (recommendation: EventRecommendation) => void;
  onRemoved?: (memberId: number) => void;
}

export function RecommendMemberDialog({
  open,
  onOpenChange,
  eventId,
  fixedMember = null,
  onRecommended,
  onRemoved,
}: RecommendMemberDialogProps) {
  const t = useTranslations("recommendations");
  const tc = useTranslations("common.actions");
  const api = useApi();
  const recommendMutation = useRecommendMember(eventId);
  const removeMutation = useRemoveRecommendation(eventId);

  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [note, setNote] = React.useState("");
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [duplicateMember, setDuplicateMember] = React.useState<{ id: number; name: string } | null>(null);

  const needsDirectory = open && !fixedMember;
  const membersQuery = useQuery({
    queryKey: ["members", "directory"],
    queryFn: () => api.members.list(),
    enabled: needsDirectory,
  });

  const memberOptions: MemberOption[] = React.useMemo(
    () =>
      (membersQuery.data ?? []).map((m) => ({
        id: m.id,
        label: m.name,
        uni_id: m.uni_id,
        email: m.email,
      })),
    [membersQuery.data],
  );

  React.useEffect(() => {
    if (open) {
      setSelectedId(fixedMember?.id ?? null);
      setNote("");
      setPickerOpen(false);
      setDuplicateMember(null);
    }
  }, [open, fixedMember]);

  const activeMember = React.useMemo(() => {
    if (fixedMember) return fixedMember;
    if (selectedId == null) return null;
    const found = memberOptions.find((m) => m.id === selectedId);
    return found ? { id: found.id, name: found.label } : null;
  }, [fixedMember, selectedId, memberOptions]);

  const isBusy = recommendMutation.isPending || removeMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMember) return;

    try {
      const created = await recommendMutation.mutateAsync({
        member_id: activeMember.id,
        note: normalizeRecommendationNote(note),
      });
      toast.success(t("recommendedSuccess", { name: activeMember.name }));
      onRecommended?.(created);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 409) {
        setDuplicateMember(activeMember);
        toast.warning(t("alreadyRecommended"));
        return;
      }
      toast.error(errorMessage(err, t("recommendFailed")));
    }
  };

  const handleRemoveDuplicate = async () => {
    if (!duplicateMember) return;
    try {
      await removeMutation.mutateAsync(duplicateMember.id);
      toast.success(t("removedSuccess", { name: duplicateMember.name }));
      onRemoved?.(duplicateMember.id);
      setDuplicateMember(null);
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err, t("removeFailed")));
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("dialogTitle")}</DialogTitle>
            <DialogDescription>{t("dialogDescription")}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t("memberLabel")}</Label>
              {fixedMember ? (
                <div className="bg-surface-2 border-line flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium">
                  <UserRound className="text-ink-2 size-4 shrink-0" aria-hidden="true" />
                  <bdi>{fixedMember.name}</bdi>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-start font-normal"
                  onClick={() => setPickerOpen(true)}
                  disabled={isBusy}
                >
                  <UserRound className="text-ink-2 size-4 shrink-0" aria-hidden="true" />
                  {activeMember ? (
                    <bdi className="truncate font-medium">{activeMember.name}</bdi>
                  ) : (
                    <span className="text-ink-2">{t("chooseMember")}</span>
                  )}
                </Button>
              )}
            </div>

            {duplicateMember && duplicateMember.id === activeMember?.id && (
              <div
                role="status"
                className="border-line bg-surface-2 flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-xs"
              >
                <span className="text-ink-2">{t("alreadyRecommended")}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleRemoveDuplicate()}
                  disabled={isBusy}
                >
                  {removeMutation.isPending ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Trash2 />
                  )}
                  {t("removeMyRecommendation")}
                </Button>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="recommendation-note">{t("noteLabel")}</Label>
              <Textarea
                id="recommendation-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("notePlaceholder")}
                maxLength={MAX_NOTE_LENGTH}
                rows={3}
                disabled={isBusy}
                className="resize-none"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isBusy}
              >
                {tc("cancel")}
              </Button>
              <Button type="submit" disabled={!activeMember || isBusy}>
                {recommendMutation.isPending ? (
                  <>
                    <Loader2 className="animate-spin" />
                    {t("saving")}
                  </>
                ) : (
                  <>
                    <Star />
                    {t("submit")}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {!fixedMember && (
        <MemberSelectDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          memberOptions={memberOptions}
          selectedIds={selectedId != null ? [selectedId] : []}
          onSelectionChange={(ids) => {
            setSelectedId(ids[0] ?? null);
            setDuplicateMember(null);
          }}
          maxSelections={1}
          allowCreate={false}
          title={t("pickMemberTitle")}
          description={t("pickMemberDescription")}
          isLoading={membersQuery.isPending}
          error={membersQuery.isError ? errorMessage(membersQuery.error, t("loadMembersFailed")) : undefined}
          onRetry={() => void membersQuery.refetch()}
        />
      )}
    </>
  );
}
