"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  Trash2,
  User,
  X,
  XCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { IconTile, RowsSkeleton, SOFT, type StateTone } from "@/components/gdg";
import { ListCard, ListEmpty } from "@/components/list-card";
import { Pills, type Pill } from "@/components/pills";
import { RequestPointsDialog } from "@/components/points/request-points-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { useAccess } from "@/hooks/use-access";
import {
  useApprovePointRequest,
  usePointRequests,
  useRejectPointRequest,
  useWithdrawPointRequest,
} from "@/hooks/use-point-requests";
import { pointsKeys } from "@/hooks/use-points";
import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { PointRequest, PointRequestStatus } from "@/lib/api-types";
import { useFormatters } from "@/lib/format";
import {
  MAX_REVIEW_NOTE,
  canWithdrawPointRequest,
  countPointRequestsByStatus,
  filterPointRequests,
  normalizeReviewNote,
  type PointRequestFilter,
} from "@/lib/point-requests";

const OPTIONS_STALE_MS = 5 * 60 * 1000;

const STATUS_TONE: Record<PointRequestStatus, StateTone> = {
  pending: "yellow",
  approved: "green",
  rejected: "red",
};

const STATUS_ICON: Record<PointRequestStatus, typeof Clock> = {
  pending: Clock,
  approved: CheckCircle2,
  rejected: XCircle,
};

export default function PointRequestsPage() {
  return (
    <React.Suspense>
      <PointRequestsContent />
    </React.Suspense>
  );
}

function PointRequestsContent() {
  const t = useTranslations("pointRequests");
  const locale = useLocale();
  const fmt = useFormatters();
  const api = useApi();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { access, can } = useAccess();

  const canRequest = can("points.request");
  const canReview = can("points.request_review");
  const canViewMembers = can("members.view");

  const [statusFilter, setStatusFilter] = React.useState<PointRequestFilter>("pending");
  const [mineOnly, setMineOnly] = React.useState(false);
  const [reviewTarget, setReviewTarget] = React.useState<{
    request: PointRequest;
    decision: "approve" | "reject";
  } | null>(null);
  const [reviewNote, setReviewNote] = React.useState("");
  const [withdrawTarget, setWithdrawTarget] = React.useState<PointRequest | null>(null);

  const createOpen = searchParams.get("new") === "1" && canRequest;
  const setCreateOpen = (open: boolean) => {
    router.replace(open ? `${pathname}?new=1` : pathname, { scroll: false });
  };

  const requestsQuery = usePointRequests(mineOnly ? { mine: true } : undefined, canRequest || canReview);
  const approveMutation = useApprovePointRequest();
  const rejectMutation = useRejectPointRequest();
  const withdrawMutation = useWithdrawPointRequest();

  const actionsQuery = useQuery({
    queryKey: pointsKeys.actions,
    queryFn: () => api.actions.all(),
    staleTime: OPTIONS_STALE_MS,
    enabled: canRequest,
  });
  const departmentsQuery = useQuery({
    queryKey: pointsKeys.departments,
    queryFn: () => api.departments.list(),
    staleTime: OPTIONS_STALE_MS,
  });
  const membersQuery = useQuery({
    queryKey: pointsKeys.members,
    queryFn: () => api.members.list(),
    staleTime: OPTIONS_STALE_MS,
    enabled: canViewMembers,
  });

  const departmentById = React.useMemo(() => {
    const map = new Map<number, string>();
    for (const d of departmentsQuery.data ?? []) {
      map.set(d.id, locale === "ar" ? d.ar_name || d.name : d.name || d.ar_name);
    }
    return map;
  }, [departmentsQuery.data, locale]);

  const memberById = React.useMemo(() => {
    const map = new Map<number, string>();
    for (const m of membersQuery.data ?? []) {
      map.set(m.id, m.name);
    }
    return map;
  }, [membersQuery.data]);

  const allRequests = React.useMemo(() => requestsQuery.data ?? [], [requestsQuery.data]);
  const counts = React.useMemo(() => countPointRequestsByStatus(allRequests), [allRequests]);
  const visibleRequests = React.useMemo(
    () => filterPointRequests(allRequests, statusFilter),
    [allRequests, statusFilter],
  );

  const filterPills = React.useMemo<Pill<PointRequestFilter>[]>(
    () => [
      { value: "pending", label: t("status.pending"), count: counts.pending, mine: canReview && counts.pending > 0 },
      { value: "approved", label: t("status.approved"), count: counts.approved },
      { value: "rejected", label: t("status.rejected"), count: counts.rejected },
      { value: "all", label: t("status.all"), count: allRequests.length },
    ],
    [t, counts, allRequests.length, canReview],
  );

  const openReview = (request: PointRequest, decision: "approve" | "reject") => {
    setReviewNote("");
    setReviewTarget({ request, decision });
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    const note = normalizeReviewNote(reviewNote);
    try {
      if (reviewTarget.decision === "approve") {
        await approveMutation.mutateAsync({ id: reviewTarget.request.id, review_note: note });
        toast.success(t("approvedSuccess"));
      } else {
        await rejectMutation.mutateAsync({ id: reviewTarget.request.id, review_note: note });
        toast.success(t("rejectedSuccess"));
      }
      setReviewTarget(null);
      setReviewNote("");
    } catch (err) {
      toast.error(
        errorMessage(
          err,
          reviewTarget.decision === "approve" ? t("approveFailed") : t("rejectFailed"),
        ),
      );
    }
  };

  const handleConfirmWithdraw = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!withdrawTarget) return;
    try {
      await withdrawMutation.mutateAsync(withdrawTarget.id);
      toast.success(t("withdrawnSuccess"));
      setWithdrawTarget(null);
    } catch (err) {
      toast.error(errorMessage(err, t("withdrawFailed")));
    }
  };

  const resolveRecipientLabels = (req: PointRequest): string[] => {
    if (req.recipient_type === "department") {
      return (req.department_ids ?? []).map((id) => departmentById.get(id) ?? `#${id}`);
    }
    return (req.member_ids ?? []).map((id) => memberById.get(id) ?? `#${id}`);
  };

  const isReviewing = approveMutation.isPending || rejectMutation.isPending;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pills
          items={filterPills}
          value={statusFilter}
          onChange={setStatusFilter}
          label={t("filterLabel")}
        />
        {canReview && canRequest ? (
          <Button
            type="button"
            variant={mineOnly ? "default" : "outline"}
            size="sm"
            aria-pressed={mineOnly}
            onClick={() => setMineOnly((v) => !v)}
          >
            {t("mineOnly")}
          </Button>
        ) : null}
      </div>

      {requestsQuery.isPending ? (
        <ListCard className="px-4" aria-busy="true">
          <RowsSkeleton rows={4} />
        </ListCard>
      ) : requestsQuery.isLoadingError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("loadFailedDescription")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void requestsQuery.refetch()}
              disabled={requestsQuery.isFetching}
            >
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : visibleRequests.length === 0 ? (
        <ListCard>
          <ListEmpty>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{t(`empty.${statusFilter}`)}</span>
              {canRequest && statusFilter === "pending" ? (
                <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus />
                  {t("newRequest")}
                </Button>
              ) : null}
            </div>
          </ListEmpty>
        </ListCard>
      ) : (
        <ListCard>
          <ul className="divide-line divide-y">
            {visibleRequests.map((req) => {
              const tone = STATUS_TONE[req.status];
              const StatusIcon = STATUS_ICON[req.status];
              const recipients = resolveRecipientLabels(req);
              const canWithdraw = canWithdrawPointRequest(req, access);
              const signedPoints = req.points > 0 ? `+${fmt.number(req.points)}` : fmt.number(req.points);
              const pointsTone = req.points > 0 ? SOFT.green : SOFT.red;

              return (
                <li key={req.id} className="flex flex-col gap-3 px-4 py-4">
                  <div className="flex items-start gap-3">
                    <IconTile tone={tone} icon={StatusIcon} />
                    <div className="min-w-0 flex-1 space-y-1.5 text-start">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15px] leading-snug font-bold">
                          <bdi>{req.title}</bdi>
                        </p>
                        <span
                          dir="ltr"
                          className={`tabular inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${pointsTone}`}
                        >
                          {signedPoints}
                        </span>
                        {/* The filter already says it when it shows one state. */}
                        {statusFilter === "all" ? (
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${SOFT[tone]}`}>
                            {t(`status.${req.status}`)}
                          </span>
                        ) : null}
                      </div>

                      <div className="text-ink-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1">
                          {req.recipient_type === "member" ? (
                            <User className="size-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {recipients.slice(0, 3).map((name, idx) => (
                              <React.Fragment key={`${req.id}-r-${idx}`}>
                                {idx > 0 ? (locale === "ar" ? "، " : ", ") : ""}
                                <bdi>{name}</bdi>
                              </React.Fragment>
                            ))}
                            {recipients.length > 3 ? ` +${recipients.length - 3}` : ""}
                          </span>
                        </span>
                        <span>
                          {t("requestedBy", { name: req.requested_by_name })}
                        </span>
                        <span className="tabular">
                          {fmt.custom(req.created_at, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        {!req.is_public ? (
                          <span className={`rounded-full px-2 py-0.5 font-medium ${SOFT.gray}`}>
                            {t("private")}
                          </span>
                        ) : null}
                      </div>

                      {req.reason ? (
                        <p className="text-ink-2 text-sm leading-relaxed whitespace-pre-wrap break-words">
                          <bdi>{req.reason}</bdi>
                        </p>
                      ) : null}

                      {req.status !== "pending" && (req.reviewed_by_name || req.review_note) ? (
                        <div className="bg-surface-2 mt-1 space-y-1 rounded-xl px-3 py-2 text-xs">
                          {req.reviewed_by_name ? (
                            <p className="text-ink-2 font-medium">
                              {t(req.status === "approved" ? "approvedBy" : "rejectedBy", {
                                name: req.reviewed_by_name,
                              })}
                              {req.reviewed_at
                                ? ` · ${fmt.custom(req.reviewed_at, {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                  })}`
                                : ""}
                            </p>
                          ) : null}
                          {req.review_note ? (
                            <p className="text-foreground whitespace-pre-wrap break-words">
                              <bdi>{req.review_note}</bdi>
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {req.status === "pending" && (canReview || canWithdraw) ? (
                    <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 sm:ps-13">
                      {canReview ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="max-sm:px-3"
                            onClick={() => openReview(req, "approve")}
                          >
                            <Check />
                            {t("approve")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="max-sm:px-3"
                            onClick={() => openReview(req, "reject")}
                          >
                            <X />
                            {t("reject")}
                          </Button>
                        </>
                      ) : null}
                      {canWithdraw ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="max-sm:px-3"
                          onClick={() => setWithdrawTarget(req)}
                        >
                          <Trash2 />
                          {t("withdraw")}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </ListCard>
      )}

      {canRequest ? (
        <RequestPointsDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          canViewMembers={canViewMembers}
          members={membersQuery.data ?? []}
          departments={departmentsQuery.data ?? []}
          actions={actionsQuery.data ?? []}
        />
      ) : null}

      <Dialog
        open={reviewTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isReviewing) setReviewTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleConfirmReview} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>
                {reviewTarget?.decision === "approve"
                  ? t("reviewDialog.approveTitle")
                  : t("reviewDialog.rejectTitle")}
              </DialogTitle>
              <DialogDescription>
                {reviewTarget
                  ? t(
                      reviewTarget.decision === "approve"
                        ? "reviewDialog.approveDescription"
                        : "reviewDialog.rejectDescription",
                      { title: reviewTarget.request.title, points: fmt.number(reviewTarget.request.points) },
                    )
                  : null}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pr-review-note">{t("reviewDialog.noteLabel")}</Label>
                <bdi dir="ltr" className="text-ink-2 tabular text-xs">
                  {reviewNote.length} / {MAX_REVIEW_NOTE}
                </bdi>
              </div>
              <Textarea
                id="pr-review-note"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                maxLength={MAX_REVIEW_NOTE}
                rows={3}
                disabled={isReviewing}
                placeholder={t("reviewDialog.notePlaceholder")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewTarget(null)}
                disabled={isReviewing}
              >
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                variant={reviewTarget?.decision === "reject" ? "destructive" : "default"}
                disabled={isReviewing}
              >
                {isReviewing ? (
                  <>
                    <Loader2 className="animate-spin" />
                    {t("reviewDialog.saving")}
                  </>
                ) : reviewTarget?.decision === "approve" ? (
                  t("approve")
                ) : (
                  t("reject")
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={withdrawTarget !== null}
        onOpenChange={(open) => {
          if (!open && !withdrawMutation.isPending) setWithdrawTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("withdrawDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {withdrawTarget
                ? t("withdrawDialog.description", { title: withdrawTarget.title })
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={withdrawMutation.isPending}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmWithdraw} disabled={withdrawMutation.isPending}>
              {withdrawMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  {t("withdrawDialog.withdrawing")}
                </>
              ) : (
                t("withdraw")
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
