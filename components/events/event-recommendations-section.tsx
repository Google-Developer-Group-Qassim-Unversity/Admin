"use client";

import * as React from "react";
import { Loader2, Star, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { SectionHead } from "@/components/gdg";
import { ListCard } from "@/components/list-card";
import { MemberDetailsTrigger, memberInitials } from "@/components/member-details";
import { RecommendMemberDialog } from "@/components/responses-tab-components/recommend-member-dialog";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/hooks/use-access";
import { useEventRecommendations, useRemoveRecommendation } from "@/hooks/use-recommendations";
import { errorMessage } from "@/lib/api/errors";
import type { Event, EventRecommendation } from "@/lib/api-types";
import { useTimeAgo } from "@/lib/format";

/**
 * People recommended for an event who haven't applied: whoever has shows it on
 * their own row. Somebody who can recommend but not read the applicants sees
 * only this, with the recommendations they made while the page was open.
 */
export function EventRecommendationsSection({ event, applied }: { event: Event; applied?: ReadonlySet<number> }) {
  const t = useTranslations("recommendations");
  const { access, can } = useAccess();
  const ago = useTimeAgo();

  const canReview = can("submissions.review", event.department_id);
  const canRecommend = can("submissions.recommend");
  const canPickMember = canRecommend && can("members.view");

  const query = useEventRecommendations(event.id, canReview);
  const remove = useRemoveRecommendation(event.id);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [sessionRecs, setSessionRecs] = React.useState<EventRecommendation[]>([]);

  if (!canReview && !canPickMember) return null;

  const items = canReview ? (query.data ?? []).filter((rec) => !applied?.has(rec.member_id)) : sessionRecs;
  // For a reviewer with nobody to show and nothing to add, the section is only noise.
  if (canReview && !items.length && !canPickMember && !query.isError) return null;

  const handleRemove = async (rec: EventRecommendation) => {
    try {
      await remove.mutateAsync(rec.member_id);
      setSessionRecs((prev) => prev.filter((item) => item.id !== rec.id));
      toast.success(t("removedSuccess", { name: rec.member_name }));
    } catch (err) {
      toast.error(errorMessage(err, t("removeFailed")));
    }
  };

  return (
    <section aria-labelledby="event-recommendations">
      <SectionHead
        id="event-recommendations"
        title={canReview ? t("notApplied") : t("sectionTitle")}
        count={items.length || undefined}
        action={
          canPickMember ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
              <Star />
              {t("recommendMember")}
            </Button>
          ) : undefined
        }
      />
      {query.isError ? (
        <p className="text-red-ink text-[14px]">{t("loadFailed")}</p>
      ) : items.length === 0 ? (
        <p className="text-ink-2 max-w-[60ch] text-[14px] text-pretty">{t("crossDepartmentHint")}</p>
      ) : (
        <ListCard>
          <ul>
            {items.map((rec) => {
              const isMine = canRecommend && access?.member_id != null && rec.recommended_by_id === access.member_id;
              const isRemoving = remove.isPending && remove.variables === rec.member_id;
              return (
                <li key={rec.id} className="border-line flex items-center gap-3 border-b px-4 py-3 last:border-b-0">
                  <span aria-hidden="true" className="bg-yellow-soft text-yellow-ink grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-bold">
                    {memberInitials(rec.member_name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-bold">
                      <MemberDetailsTrigger member={{ id: rec.member_id, name: rec.member_name }} />
                    </p>
                    {rec.note ? (
                      <p className="text-[14px] break-words">
                        <bdi>{rec.note}</bdi>
                      </p>
                    ) : null}
                    <p className="text-ink-2 text-[13px]">{t("recommendedBy", { name: rec.recommended_by_name, when: ago(rec.created_at) })}</p>
                  </div>
                  {isMine ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={isRemoving}
                      aria-label={t("removeMyRecommendationAria", { name: rec.member_name })}
                      onClick={() => void handleRemove(rec)}
                      className="text-ink-2 shrink-0"
                    >
                      {isRemoving ? <Loader2 className="animate-spin" /> : <X />}
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </ListCard>
      )}

      {canPickMember && (
        <RecommendMemberDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          eventId={event.id}
          onRecommended={(created) => {
            if (!canReview) setSessionRecs((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
          }}
          onRemoved={(memberId) => {
            if (!canReview) setSessionRecs((prev) => prev.filter((item) => item.member_id !== memberId));
          }}
        />
      )}
    </section>
  );
}
