"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { AttentionList, EventsNow, StageBoard, Stats, TeamInbox, type Stat } from "@/components/dashboard/overview";
import { YourTurn, waitingOnYou } from "@/components/dashboard/your-turn";
import { SectionLink } from "@/components/list-card";
import { SectionHead } from "@/components/najdi";
import { BookingCalendar } from "@/components/pipeline/booking-calendar";
import { RequestList } from "@/components/pipeline/request-list";
import { ClubPulse } from "@/components/dashboard/club-pulse";
import { usePipelineRole } from "@/components/pipeline/roles";
import { PageTitle } from "@/components/page-title";
import { useAccess } from "@/hooks/use-access";
import { useAttention } from "@/hooks/use-attention";
import { useEvents } from "@/hooks/use-event";
import { memberStatsQuery } from "@/hooks/use-members";
import { useInbox, usePipelineMe, usePipelineOverview } from "@/hooks/use-pipeline";
import { useApi } from "@/lib/api/client";
import { useFormatters } from "@/lib/format";
import { isEventLive, isEventRegistrationOpen } from "@/lib/event-lifecycle";

/**
 * Home. The event pipeline is the club's main way to make an event, so it is
 * the heart of this page: whose turn it is (one feature card), the caller's own
 * requests, what waits on their teams and where everything stands. Events,
 * attention and the real numbers follow. Someone without pipeline access gets
 * the events half.
 */
export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const fmt = useFormatters();
  const { user } = useUser();
  const { can, canOpen, access } = useAccess();
  const pipelineAllowed = Boolean(access) && canOpen("/pipeline");

  const me = usePipelineMe({ enabled: pipelineAllowed });
  const pipeline = pipelineAllowed && me.data?.has_access === true;
  const role = usePipelineRole(me.data);
  const ownIds = role.ownDepartmentIds;
  const overview = usePipelineOverview(pipeline);
  // Only the caller's own teams: a super admin's card and inbox are theirs, not every team's.
  const withTeam = pipeline && role.ownTeams.length > 0;
  const inbox = useInbox(withTeam);
  const ownInbox = React.useMemo(
    () => (inbox.data ?? []).filter((item) => item.status === "open" && role.ownsTeam(item.team)),
    [inbox.data, role],
  );
  const oversees = pipeline && role.isSuperAdmin;
  const { data: events, isPending: eventsPending } = useEvents(undefined);
  const attention = useAttention();
  const canSeeMembers = can("members.view");
  const api = useApi();
  const members = useQuery({ ...memberStatsQuery(api), enabled: canSeeMembers });
  const { data: emailStats } = useQuery({
    queryKey: ["emails", "stats", "dashboard", 1],
    queryFn: () => api.emails.dashboardStats(1),
  });

  const all = React.useMemo(() => (overview.data?.items ?? []).filter((r) => r.stage !== "cancelled"), [overview.data]);
  const mine = React.useMemo(() => all.filter((r) => ownIds.has(r.department.id)), [all, ownIds]);
  const waiting = React.useMemo(() => waitingOnYou(mine), [mine]);
  // Oldest first, one entry per request: the card takes the task that has waited longest.
  const teamTasks = React.useMemo(
    () =>
      [...new Map(ownInbox.map((item) => [item.request.id, item])).values()].sort((a, b) =>
        (a.opened_at ?? "").localeCompare(b.opened_at ?? ""),
      ),
    [ownInbox],
  );
  const mineSorted = React.useMemo(() => {
    const first = new Set(waiting.map((w) => w.request.id));
    return [...mine].sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id))).slice(0, 4);
  }, [mine, waiting]);
  const stagesTitle = me.data?.is_super_admin ? t("stages.club") : t("stages.yours");

  const [now] = React.useState(() => Date.now());
  const counts = React.useMemo(() => {
    const list = (events ?? []).filter((e) => e.status === "published");
    return {
      open: list.filter((e) => isEventRegistrationOpen(e, now)).length,
      live: list.filter((e) => isEventLive(e, now)).length,
    };
  }, [events, now]);

  const pending = members.data ? members.data.total - members.data.authenticated : 0;
  const stats: Stat[] = [
    { label: t("tiles.open"), value: counts.open },
    { label: t("tiles.live"), value: counts.live },
    ...(canSeeMembers && members.data
      ? [
          {
            label: t("tiles.members"),
            value: fmt.number(members.data.total),
            note: pending > 0 ? t("tiles.membersHint", { pending }) : undefined,
          },
        ]
      : []),
    { label: t("tiles.emails"), value: emailStats?.total_24h ?? 0 },
  ];

  const title = <PageTitle title={user?.firstName ? t("greeting", { name: user.firstName }) : t("title")} />;
  const eventsNow = <EventsNow events={events} isPending={eventsPending} />;
  const attentionList = (
    <AttentionList
      items={attention.items}
      oldDraftsCount={attention.oldDraftsCount}
      isPending={attention.isPending}
      club={access?.is_super_admin === true}
    />
  );

  if (!pipeline) {
    return (
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 lg:mx-0">
        {title}
        <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-7">
            {eventsNow}
            <Stats stats={stats} />
          </div>
          {attentionList}
        </div>
      </div>
    );
  }

  // The feature card already shows the first team task when the reader's own requests ask for nothing.
  const otherTasks = waiting.length ? teamTasks : teamTasks.slice(1);

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 lg:mx-0">
      {title}
      {/* One column on a phone, in the order the job happens: the two columns dissolve and `order` places the
          side column's parts. */}
      <div className="flex flex-col gap-7 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_372px]">
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-7">
          <YourTurn waiting={waiting} teamTasks={teamTasks} isPending={overview.isPending || (withTeam && inbox.isPending)} />
          {otherTasks.length ? (
            <TeamInbox items={otherTasks} title={t(waiting.length ? "inboxTitle" : "inboxMore")} />
          ) : null}
          {oversees ? <ClubPulse requests={all} isPending={overview.isPending} /> : null}
          {ownIds.size ? (
            <section aria-labelledby="your-requests" className="max-lg:order-2">
              <SectionHead
                id="your-requests"
                title={t("yourRequests")}
                action={<SectionLink href="/pipeline?view=department">{t("all")}</SectionLink>}
              />
              <RequestList
                items={mineSorted}
                isPending={overview.isPending}
                empty={t("noRequests")}
                role={role}
                showDepartment={ownIds.size > 1}
              />
            </section>
          ) : null}
          <div className="max-lg:order-2">{eventsNow}</div>
          <div className="max-lg:order-3">
            <Stats stats={stats} />
          </div>
        </div>
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-7">
          <DashboardCalendar />
          <div className="max-lg:order-1">{attentionList}</div>
        </div>
      </div>
      {all.length ? (
        <div className="mt-2 max-lg:hidden">
          <StageBoard requests={all} title={stagesTitle} />
        </div>
      ) : null}
    </div>
  );
}

/** The booking calendar, read-only, beside the page's lists: a booked day opens its request. */
function DashboardCalendar() {
  const t = useTranslations("pipeline");
  const router = useRouter();
  return (
    <section aria-label={t("calendar.title")} className="bg-card border-line rounded-xl border p-4 max-lg:hidden">
      <BookingCalendar
        showNotes={false}
        onDayClick={(day) => {
          const first = day.requests?.[0];
          if (first) router.push(`/pipeline/requests/${first.id}`);
        }}
        isSelectable={(day) => Boolean(day.requests?.length)}
      />
    </section>
  );
}
