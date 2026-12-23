"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Ban, CalendarPlus, CircleHelp } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Pills } from "@/components/pills";
import { BanEditor } from "@/components/pipeline/ban-editor";
import { BookPanel } from "@/components/pipeline/book-panel";
import { BookingCalendar } from "@/components/pipeline/booking-calendar";
import { usePipelineRole, type PipelineRole } from "@/components/pipeline/roles";
import { PipelineGate } from "@/components/pipeline/shared";
import { ClubView, DepartmentView, DeskView } from "@/components/pipeline/views";
import { waitingOnYou } from "@/components/dashboard/your-turn";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/hooks/use-access";
import { useInbox, useRequestSlice } from "@/hooks/use-pipeline";
import { cn } from "@/lib/utils";
import type { PipelineMe, PipelineTeam } from "@/lib/pipeline-types";

export default function PipelinePage() {
  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[1400px] flex-col gap-5">
      <PipelineGate>
        {(me) => (
          // useSearchParams needs a boundary so the page can still prerender.
          <React.Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
            <PipelineHome me={me} />
          </React.Suspense>
        )}
      </PipelineGate>
    </div>
  );
}

type View = "department" | PipelineTeam | "club";

/** The views the caller has, in the order the pills show them. */
function viewsFor(role: PipelineRole, hasDepartment: boolean, canViewAll: boolean): View[] {
  return [
    ...(hasDepartment ? (["department"] as const) : []),
    ...role.deskTeams,
    ...(canViewAll ? (["club"] as const) : []),
  ];
}

/**
 * Where requests stand and where new ones start. Each team works its own desk
 * (Design, Logistics and Media never share a list), a department sees its own
 * requests, and anyone holding `pipeline.view_all` also gets the whole club.
 * The view lives in the URL (`?view=design`), and booking mode too (`?book=1`)
 * so the shell's Book dates button can open it from anywhere.
 */
function PipelineHome({ me }: { me: PipelineMe }) {
  const t = useTranslations("pipeline");
  const tv = useTranslations("pipeline.views");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { can } = useAccess();
  const role = usePipelineRole(me);
  const [bans, setBans] = React.useState(false);
  const booking = searchParams.get("book") === "1";
  const mode = booking ? "book" : bans ? "bans" : "view";
  const canRequest = can("pipeline.request");
  const canBan = can("pipeline.bans");
  const canViewAll = can("pipeline.view_all");
  const calendarRef = React.useRef<HTMLElement>(null);

  const views = viewsFor(role, role.ownDepartmentIds.size > 0, canViewAll);
  const counts = useViewCounts(role, views);
  const asked = searchParams.get("view") as View | null;
  // Open on what waits on the caller: their team's desk, then their department; club oversight with nothing of their own, the club.
  const fallback =
    role.ownTeams.find((team) => counts[team]) ??
    (counts.department ? "department" : canViewAll && !role.ownTeams.length && !counts.department ? "club" : views[0]);
  const view: View = asked && views.includes(asked) ? asked : (fallback ?? "department");

  React.useEffect(() => {
    if (mode !== "view") calendarRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [mode]);

  const setView = (next: View) => router.replace(`/pipeline?view=${next}`, { scroll: false });
  const openBooking = () => {
    setBans(false);
    router.push(`/pipeline?view=${view}&book=1`, { scroll: false });
  };
  const closeBooking = () => router.replace(`/pipeline?view=${view}`, { scroll: false });

  return (
    <>
      <PageHeader
        title={t("title")}
        description={
          mode === "view" && views.length > 1 ? (
            <Pills
              label={tv("label")}
              value={view}
              onChange={setView}
              items={views.map((v) => ({
                value: v,
                label: v === "department" ? tv("tabs.department") : v === "club" ? tv("tabs.club") : t(`teams.${v}`),
                count: v === "club" ? undefined : counts[v],
                // Own work only: an overseen queue is not the reader's chore.
                mine: v === "department" || (v !== "club" && role.ownsTeam(v)),
              }))}
            />
          ) : null
        }
      >
        {mode === "view" ? (
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" className="max-sm:size-11 max-sm:p-0">
              <Link href="/pipeline/guide">
                <CircleHelp />
                <span className="max-sm:sr-only">{t("guide.open")}</span>
              </Link>
            </Button>
            {/* The phone's tab bar has its own Book. */}
            {canRequest ? (
              <Button onClick={openBooking} className="max-lg:hidden">
                <CalendarPlus />
                {t("book.start")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className={cn("min-w-0", mode !== "view" && "hidden")}>
          <ViewBody view={view} role={role} onOpenView={setView} />
        </div>

        <section
          ref={calendarRef}
          aria-labelledby="pipeline-calendar"
          className={cn(
            "bg-card border-line flex scroll-mt-24 flex-col gap-4 rounded-xl border p-4",
            mode === "view" ? "lg:sticky lg:top-24" : "sm:p-5 lg:col-span-2",
          )}
        >
          {mode === "book" ? (
            <BookPanel me={me} ownIds={role.ownDepartmentIds} onDone={closeBooking} />
          ) : mode === "bans" ? (
            <BanEditor onDone={() => setBans(false)} />
          ) : (
            <>
              <h2 id="pipeline-calendar" className="sr-only">{t("calendar.title")}</h2>
              <BookingCalendar
                onDayClick={(day) => {
                  const first = day.requests?.[0];
                  if (first) router.push(`/pipeline/requests/${first.id}`);
                }}
                isSelectable={(day) => Boolean(day.requests?.length)}
              />
              {canBan ? (
                <Button variant="outline" onClick={() => setBans(true)}>
                  <Ban />
                  {t("bans.edit")}
                </Button>
              ) : null}
            </>
          )}
        </section>
      </div>
    </>
  );
}

function ViewBody({
  view,
  role,
  onOpenView,
}: {
  view: View;
  role: PipelineRole;
  onOpenView: (view: View) => void;
}) {
  if (view === "department") return <DepartmentView role={role} />;
  if (view === "club") return <ClubView role={role} onOpenView={onOpenView} />;
  return <DeskView team={view} role={role} />;
}

/**
 * What waits in each view, for the counts on the pills: a team's open tasks (one
 * inbox call), and the caller's own department's requests that need them.
 */
function useViewCounts(role: PipelineRole, views: View[]): Partial<Record<View, number>> {
  const inbox = useInbox(role.deskTeams.length > 0);
  const departmentIds = [...role.ownDepartmentIds].sort((a, b) => a - b);
  const department = useRequestSlice(
    { departmentIds, state: "active", pageSize: 100 },
    { enabled: views.includes("department") && departmentIds.length > 0 },
  );
  return React.useMemo(() => {
    const out: Partial<Record<View, number>> = {};
    for (const item of inbox.data ?? []) {
      if (item.status === "open") out[item.team] = (out[item.team] ?? 0) + 1;
    }
    out.department = waitingOnYou(department.data?.items ?? []).length;
    return out;
  }, [inbox.data, department.data]);
}
