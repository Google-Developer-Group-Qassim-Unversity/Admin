"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarPlus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { EventPoster } from "@/components/event-bits";
import { ShapeRow } from "@/components/shapes";
import { Count } from "@/components/gdg";
import { JourneyHead, JourneyRow, useJourneyWords } from "@/components/journey";
import { ListCard } from "@/components/list-card";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/hooks/use-access";
import { useEvents } from "@/hooks/use-event";
import { useJourneys } from "@/hooks/use-journeys";
import { useSemesters } from "@/hooks/use-semesters";
import type { Event } from "@/lib/api-types";
import { FINISHED, byDate, byUrgency, type Journey } from "@/lib/journey";
import { parseLocalDateTime } from "@/lib/utils";

/** `current` is everything not closed yet, booked or out; the rest are the event's three ways of being over. */
const STATES = ["current", "finished", "cancelled", "old"] as const;
type State = (typeof STATES)[number];
/** Posters shown at once; "show more" adds as many again. */
const PAGE = 24;

const matches = (query: string, ...texts: (string | null | undefined)[]) =>
  !query || texts.some((text) => text?.toLocaleLowerCase().includes(query));

/**
 * Every event from the day it is booked, as one list: first what waits on the
 * reader, then what others have. Finished ones are remembered by their poster.
 * The filters live in the URL, so a link can open the whole club's.
 */
export function EventsContent() {
  const t = useTranslations("events");
  const router = useRouter();
  const params = useSearchParams();
  const { can } = useAccess();
  const { journeys, own, pipeline, isPending, error } = useJourneys();
  const [query, setQuery] = React.useState("");

  const state = STATES.find((s) => s === params.get("view")) ?? "current";
  // Opens on the reader's departments, or on the whole club when they run nothing now (the teams rarely do).
  const runsSome = isPending || journeys.some((j) => j.at < FINISHED && j.departmentId != null && own.has(j.departmentId));
  const of = params.get("of") ?? (runsSome ? "mine" : "club");
  const club = !own.size || of === "club";
  const go = (next: { of?: "mine" | "club"; view?: State }) => {
    const of = next.of ?? (club ? "club" : "mine");
    const view = next.view ?? state;
    const search = new URLSearchParams({ ...(own.size ? { of } : {}), ...(view !== "current" ? { view } : {}) });
    router.replace(search.size ? `/events?${search}` : "/events", { scroll: false });
  };
  const needle = query.trim().toLocaleLowerCase();
  const mine = (departmentId: number | null | undefined) => club || (departmentId != null && own.has(departmentId));

  return (
    <div className="flex w-full max-w-[1280px] flex-col gap-5">
      <PageHeader title={t("title")}>
        {can("events.create_direct") ? (
          <Button asChild variant="outline">
            <Link href="/pipeline?mode=direct">
              <CalendarPlus />
              {t("createDirect")}
            </Link>
          </Button>
        ) : null}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2.5">
        {own.size ? (
          <SegmentedControl
            label={t("of.label")}
            value={club ? "club" : "mine"}
            onValueChange={(of) => go({ of: of as "mine" | "club" })}
            options={[
              { value: "mine", label: t("of.mine") },
              { value: "club", label: t("of.club") },
            ]}
            className="sm:w-[270px]"
          />
        ) : null}
        <Select value={state} onValueChange={(view) => go({ view: view as State })}>
          <SelectTrigger className="bg-card w-auto min-w-32 max-sm:flex-1" aria-label={t("state.label")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`state.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative min-w-0 max-sm:flex-[2] sm:ms-auto sm:w-72">
          <Search className="text-ink-3 pointer-events-none absolute start-3.5 top-1/2 size-[18px] -translate-y-1/2" aria-hidden="true" />
          <Input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("searchName")}
            placeholder={t("searchName")}
            className="bg-card ps-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button type="button" onClick={() => setQuery("")} aria-label={t("clearSearch")} className="text-ink-3 hover:text-foreground absolute inset-y-0 end-0 grid w-11 place-items-center">
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      ) : isPending ? (
        <Skeleton className="h-[420px] w-full rounded-xl" />
      ) : state === "current" ? (
        <Current
          journeys={journeys.filter((j) => j.at < FINISHED && mine(j.departmentId) && matches(needle, j.title, j.departmentName, j.departmentArName))}
          showDepartment={club || own.size > 1}
          canBook={pipeline && !needle}
        />
      ) : (
        <Over key={state} state={state} filter={(e) => mine(e.department_id) && matches(needle, e.name, e.department_name, e.department_ar_name)} />
      )}
    </div>
  );
}

function Current({ journeys, showDepartment, canBook }: { journeys: Journey[]; showDepartment: boolean; canBook: boolean }) {
  const t = useTranslations("events");
  const yours = journeys.filter((j) => j.action).sort(byUrgency);
  const others = journeys.filter((j) => !j.action).sort(byDate);
  if (!journeys.length) {
    return (
      <Nothing title={t("noneFound")}>
        {canBook ? (
          <Button asChild size="xl">
            <Link href="/pipeline?book=1">
              <CalendarPlus />
              {t("bookFirst")}
            </Link>
          </Button>
        ) : null}
      </Nothing>
    );
  }
  const head = (key: "yours" | "others", count: number) => (
    <h2 id={`events-${key}`} className="flex items-center gap-2.5 pb-3 text-[21px] leading-snug font-bold">
      {t(key)}
      <Count tone={key === "yours" ? "yellow" : undefined}>{count}</Count>
    </h2>
  );
  const row = (j: Journey) => <JourneyRow key={j.id} journey={j} showDepartment={showDepartment} />;
  return (
    <div className="flex flex-col gap-9">
      {yours.length ? (
        <section aria-labelledby="events-yours" className="@container">
          {head("yours", yours.length)}
          <JourneyHead className="pt-0! pb-2" />
          <ul className="flex flex-col gap-2.5">{yours.map(row)}</ul>
        </section>
      ) : null}
      {others.length ? (
        <section aria-labelledby="events-others">
          {head("others", others.length)}
          <ListCard>
            <JourneyHead />
            <ul>{others.map(row)}</ul>
          </ListCard>
        </section>
      ) : null}
    </div>
  );
}

/** Events that are over, as the posters people remember them by. */
function Over({ state, filter }: { state: Exclude<State, "current">; filter: (event: Event) => boolean }) {
  const t = useTranslations("events");
  const words = useJourneyWords();
  const { data } = useEvents(undefined);
  const { data: semesters } = useSemesters();
  const [semester, setSemester] = React.useState("all");
  const [shown, setShown] = React.useState(PAGE);
  const [now] = React.useState(() => Date.now());

  const events = (data ?? [])
    .filter((e) => {
      const over = parseLocalDateTime(e.end_datetime).getTime() < now;
      const is = state === "cancelled" ? e.status === "cancelled" : over && e.status === (state === "old" ? "draft" : "published");
      return is && (semester === "all" || e.semester_id === semester) && filter(e);
    })
    .sort((a, b) => b.start_datetime.localeCompare(a.start_datetime));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-ink-2 tabular text-[15px]">{t("showing", { count: events.length })}</span>
        <Select value={semester} onValueChange={setSemester}>
          <SelectTrigger className="bg-card w-auto min-w-36" aria-label={t("filters.semester")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("allSemesters")}</SelectItem>
            {(semesters ?? []).map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {events.length ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] sm:gap-x-5 sm:gap-y-7">
          {events.slice(0, shown).map((e) => (
            <li key={e.id} className="group relative min-w-0">
              <EventPoster
                event={e}
                sizes="(max-width: 640px) 45vw, 230px"
                className="w-full rounded-[20px]"
              />
              <h2 className="mt-3 line-clamp-2 text-[16px] leading-snug font-extrabold">
                <Link
                  href={`/events/${e.id}`}
                  className="focus-visible:after:outline-ring outline-none after:absolute after:inset-0 after:rounded-[20px] focus-visible:after:outline-2 focus-visible:after:outline-offset-2"
                >
                  <bdi>{e.name}</bdi>
                </Link>
              </h2>
              <p className="text-ink-2 tabular text-[14px]">{words.dates(e.days.map((d) => d.date))}</p>
              {state === "finished" && e.attendance_count ? <p className="text-ink-2 tabular text-[14px]">{t("came", { count: e.attendance_count })}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <Nothing title={t("noneFound")} />
      )}
      {events.length > shown ? (
        <Button variant="outline" size="lg" className="self-center" onClick={() => setShown((n) => n + PAGE)}>
          {t("showMore")}
        </Button>
      ) : null}
    </section>
  );
}

function Nothing({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="bg-card border-line flex flex-col items-center gap-5 rounded-xl border px-6 py-14 text-center">
      <ShapeRow className="w-52" />
      <h2 className="text-[21px] font-extrabold">{title}</h2>
      {children}
    </div>
  );
}
