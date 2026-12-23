"use client";

import * as React from "react";
import { Loader2, Star, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { EmptyLine, RowsSkeleton, SectionHead } from "@/components/najdi";
import { MemberDetailsTrigger } from "@/components/member-details";
import { RecommendMemberDialog } from "@/components/responses-tab-components/recommend-member-dialog";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/hooks/use-access";
import { useEventRecommendations, useRemoveRecommendation } from "@/hooks/use-recommendations";
import { errorMessage } from "@/lib/api/errors";
import type { Event, EventRecommendation } from "@/lib/api-types";
import { useTimeAgo } from "@/lib/format";

export function EventRecommendationsSection({ event }: { event: Event }) {
  const t = useTranslations("recommendations");
  const { access, can } = useAccess();
  const ago = useTimeAgo();

  const canReview = can("submissions.review", event.department_id);
  const canRecommend = can("submissions.recommend");
  const canPickMember = canRecommend && can("members.view");

  const recommendationsQuery = useEventRecommendations(event.id, canReview);
  const removeMutation = useRemoveRecommendation(event.id);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [removingMemberId, setRemovingMemberId] = React.useState<number | null>(null);
  // Staff recommending for another department's event may not hold `submissions.review`,
  // so keep recommendations they just submitted in this session visible for quick undo.
  const [sessionRecs, setSessionRecs] = React.useState<EventRecommendation[]>([]);

  if (!canReview && !canPickMember) return null;

  const items = canReview ? (recommendationsQuery.data ?? []) : sessionRecs;

  const handleRemove = async (rec: EventRecommendation) => {
    setRemovingMemberId(rec.member_id);
    try {
      await removeMutation.mutateAsync(rec.member_id);
      setSessionRecs((prev) => prev.filter((item) => item.id !== rec.id));
      toast.success(t("removedSuccess", { name: rec.member_name }));
    } catch (err) {
      toast.error(errorMessage(err, t("removeFailed")));
    } finally {
      setRemovingMemberId(null);
    }
  };

  return (
    <section aria-labelledby="event-recommendations" className="panel flex flex-col gap-3">
      <SectionHead
        id="event-recommendations"
        title={t("sectionTitle")}
        count={canReview && !recommendationsQuery.isPending ? items.length : undefined}
        action={
          canPickMember ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
              <Star />
              {t("recommendMember")}
            </Button>
          ) : undefined
        }
      />

      {canReview ? (
        recommendationsQuery.isPending ? (
          <RowsSkeleton rows={2} />
        ) : recommendationsQuery.isError ? (
          <EmptyLine>{t("loadFailed")}</EmptyLine>
        ) : items.length === 0 ? (
          <EmptyLine>{t("empty")}</EmptyLine>
        ) : (
          <ul className="divide-rule divide-y">
            {items.map((rec) => {
              const isMine =
                canRecommend &&
                access?.member_id != null &&
                rec.recommended_by_id === access.member_id;
              const isRemoving = removingMemberId === rec.member_id;
              return (
                <li key={rec.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1 space-y-0.5 text-start">
                    <p className="text-[14.5px] font-bold">
                      <bdi>
                        <MemberDetailsTrigger member={{ id: rec.member_id, name: rec.member_name }} />
                      </bdi>
                    </p>
                    <p className="text-ink-2 text-xs">
                      {t("recommendedBy", {
                        name: rec.recommended_by_name,
                        when: ago(rec.created_at),
                      })}
                    </p>
                    {rec.note ? (
                      <p className="text-sm break-words">
                        <bdi>{rec.note}</bdi>
                      </p>
                    ) : null}
                  </div>
                  {isMine && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={isRemoving}
                      aria-label={t("removeMyRecommendationAria", { name: rec.member_name })}
                      onClick={() => void handleRemove(rec)}
                      className="text-ink-2 hover:text-door-madder-ink hover:bg-door-madder-soft shrink-0"
                    >
                      {isRemoving ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Trash2 className="size-4" />
                      )}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )
      ) : sessionRecs.length > 0 ? (
        <ul className="divide-rule divide-y">
          {sessionRecs.map((rec) => {
            const isRemoving = removingMemberId === rec.member_id;
            return (
              <li key={rec.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 space-y-0.5 text-start">
                  <p className="text-[14.5px] font-bold">
                    <bdi>{rec.member_name}</bdi>
                  </p>
                  {rec.note ? (
                    <p className="text-sm break-words">
                      <bdi>{rec.note}</bdi>
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={isRemoving}
                  aria-label={t("removeMyRecommendationAria", { name: rec.member_name })}
                  onClick={() => void handleRemove(rec)}
                  className="text-ink-2 hover:text-door-madder-ink hover:bg-door-madder-soft shrink-0"
                >
                  {isRemoving ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-ink-2 text-sm">{t("crossDepartmentHint")}</p>
      )}

      {canPickMember && (
        <RecommendMemberDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          eventId={event.id}
          onRecommended={(created) => {
            if (!canReview) {
              setSessionRecs((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
            }
          }}
          onRemoved={(memberId) => {
            if (!canReview) {
              setSessionRecs((prev) => prev.filter((item) => item.member_id !== memberId));
            }
          }}
        />
      )}
    </section>
  );
}
