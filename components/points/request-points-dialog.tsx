"use client";

import * as React from "react";
import { Building2, Loader2, User } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { ReasonPicker } from "@/components/points/reason-picker";
import { RecipientPicker, type RecipientOption } from "@/components/points/recipient-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCreatePointRequest } from "@/hooks/use-point-requests";
import { errorMessage } from "@/lib/api/errors";
import type { ActionWithUsage, Department, Member } from "@/lib/api-types";
import { reasonsFor } from "@/lib/give-points";
import {
  MAX_ABS_REQUEST_POINTS,
  MAX_POINT_REQUEST_REASON,
  MAX_POINT_REQUEST_TITLE,
  buildCreatePointRequestPayload,
  validatePointRequestForm,
  type PointRequestFieldError,
  type PointRequestFormValues,
} from "@/lib/point-requests";

function initialForm(canViewMembers: boolean): PointRequestFormValues {
  return {
    title: "",
    reason: "",
    recipient_type: canViewMembers ? "member" : "department",
    points: "",
    source_action_id: null,
    member_ids: [],
    department_ids: [],
    is_public: true,
  };
}

export function RequestPointsDialog({
  open,
  onOpenChange,
  canViewMembers,
  members,
  departments,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canViewMembers: boolean;
  members: Member[];
  departments: Department[];
  actions: ActionWithUsage[];
}) {
  const t = useTranslations("pointRequests");
  const locale = useLocale();
  const createMutation = useCreatePointRequest();

  const [form, setForm] = React.useState<PointRequestFormValues>(() => initialForm(canViewMembers));
  const [errors, setErrors] = React.useState<Set<PointRequestFieldError>>(new Set());

  React.useEffect(() => {
    if (open) {
      setForm(initialForm(canViewMembers));
      setErrors(new Set());
    }
  }, [open, canViewMembers]);

  const clearError = (field: PointRequestFieldError) => {
    setErrors((prev) => {
      if (!prev.has(field)) return prev;
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  };

  const memberOptions = React.useMemo<RecipientOption[]>(
    () =>
      members.map((m) => ({
        id: m.id,
        label: m.name,
        hint: m.uni_id || m.email || null,
      })),
    [members],
  );

  const departmentOptions = React.useMemo<RecipientOption[]>(
    () =>
      departments.map((d) => ({
        id: d.id,
        label: locale === "ar" ? d.ar_name || d.name : d.name || d.ar_name,
        hint: locale === "ar" ? d.name : d.ar_name,
      })),
    [departments, locale],
  );

  const reasons = React.useMemo(
    () => reasonsFor(actions, form.recipient_type),
    [actions, form.recipient_type],
  );

  const chosenAction = React.useMemo(
    () => (form.source_action_id == null ? null : actions.find((a) => a.id === form.source_action_id) ?? null),
    [actions, form.source_action_id],
  );

  const handleRecipientTypeChange = (nextType: "member" | "department") => {
    if (nextType === form.recipient_type) return;
    setForm((prev) => ({
      ...prev,
      recipient_type: nextType,
      source_action_id: null,
    }));
    clearError("recipients");
  };

  const handleActionSelect = (action: ActionWithUsage | null) => {
    setForm((prev) => ({
      ...prev,
      source_action_id: action?.id ?? null,
      points: action ? String(action.points) : prev.points,
      title:
        !prev.title.trim() && action
          ? locale === "ar"
            ? action.ar_action_name || action.action_name
            : action.action_name || action.ar_action_name
          : prev.title,
    }));
    if (action) {
      clearError("points");
      clearError("title");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fieldErrors = validatePointRequestForm(form);
    if (fieldErrors.length > 0) {
      setErrors(new Set(fieldErrors));
      return;
    }

    const payload = buildCreatePointRequestPayload(form, chosenAction);
    try {
      await createMutation.mutateAsync(payload);
      toast.success(t("createdSuccess"));
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err, t("createFailed")));
    }
  };

  const isSaving = createMutation.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && isSaving) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("dialog.title")}</DialogTitle>
          <DialogDescription>{t("dialog.description")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <div className="space-y-2">
            <Label>{t("dialog.recipientType")}</Label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("dialog.recipientType")}>
              <Button
                type="button"
                variant={form.recipient_type === "member" ? "default" : "outline"}
                disabled={isSaving || !canViewMembers}
                onClick={() => handleRecipientTypeChange("member")}
                aria-pressed={form.recipient_type === "member"}
              >
                <User />
                {t("recipientTypes.member")}
              </Button>
              <Button
                type="button"
                variant={form.recipient_type === "department" ? "default" : "outline"}
                disabled={isSaving}
                onClick={() => handleRecipientTypeChange("department")}
                aria-pressed={form.recipient_type === "department"}
              >
                <Building2 />
                {t("recipientTypes.department")}
              </Button>
            </div>
            {!canViewMembers ? (
              <p className="text-ink-2 text-xs">{t("dialog.membersPermissionHint")}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label>{t("dialog.recipients")}</Label>
            <RecipientPicker
              options={form.recipient_type === "member" ? memberOptions : departmentOptions}
              value={form.recipient_type === "member" ? form.member_ids : form.department_ids}
              onChange={(ids) => {
                setForm((prev) =>
                  prev.recipient_type === "member"
                    ? { ...prev, member_ids: ids }
                    : { ...prev, department_ids: ids },
                );
                clearError("recipients");
              }}
              placeholder={
                form.recipient_type === "member"
                  ? t("dialog.memberPlaceholder")
                  : t("dialog.departmentPlaceholder")
              }
              disabled={isSaving}
              invalid={errors.has("recipients")}
            />
            {errors.has("recipients") ? (
              <p className="text-red-ink text-xs">{t("errors.recipients")}</p>
            ) : null}
          </div>

          {reasons.length > 0 ? (
            <div className="space-y-2">
              <Label>{t("dialog.actionOptional")}</Label>
              <ReasonPicker
                reasons={reasons}
                value={form.source_action_id}
                label={null}
                onChange={handleActionSelect}
                disabled={isSaving}
              />
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <div className="space-y-1.5">
              <Label htmlFor="pr-title">{t("dialog.titleField")}</Label>
              <Input
                id="pr-title"
                value={form.title}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, title: e.target.value }));
                  clearError("title");
                }}
                maxLength={MAX_POINT_REQUEST_TITLE}
                placeholder={t("dialog.titlePlaceholder")}
                disabled={isSaving}
                aria-invalid={errors.has("title")}
              />
              {errors.has("title") ? (
                <p className="text-red-ink text-xs">{t("errors.title")}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pr-points">{t("dialog.pointsField")}</Label>
              <Input
                id="pr-points"
                type="number"
                inputMode="numeric"
                dir="ltr"
                min={-MAX_ABS_REQUEST_POINTS}
                max={MAX_ABS_REQUEST_POINTS}
                step={1}
                value={form.points}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, points: e.target.value }));
                  clearError("points");
                }}
                placeholder="10"
                disabled={isSaving}
                aria-invalid={errors.has("points")}
              />
              {errors.has("points") ? (
                <p className="text-red-ink text-xs">{t("errors.points")}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pr-reason">{t("dialog.reasonField")}</Label>
              <bdi dir="ltr" className="text-ink-2 tabular text-xs">
                {form.reason.length} / {MAX_POINT_REQUEST_REASON}
              </bdi>
            </div>
            <Textarea
              id="pr-reason"
              value={form.reason}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, reason: e.target.value }));
                clearError("reason");
              }}
              maxLength={MAX_POINT_REQUEST_REASON}
              rows={3}
              placeholder={t("dialog.reasonPlaceholder")}
              disabled={isSaving}
              className="resize-y"
              aria-invalid={errors.has("reason")}
            />
            {errors.has("reason") ? (
              <p className="text-red-ink text-xs">{t("errors.reason")}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="pr-public"
              checked={form.is_public}
              onChange={(e) => setForm((prev) => ({ ...prev, is_public: e.target.checked }))}
              disabled={isSaving}
              className="size-5 accent-[var(--foreground)]"
            />
            <label htmlFor="pr-public" className="text-sm font-medium">
              {t("dialog.isPublic")}
            </label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="animate-spin" />
                  {t("dialog.submitting")}
                </>
              ) : (
                t("dialog.submit")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
