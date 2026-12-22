"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CalendarDays, CalendarPlus, LayoutGrid, Rows3 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EventPosterTile, EventRow } from "@/components/event-card";
import { EventsTable } from "@/components/events-table";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { FilterBar } from "@/components/filter-bar";
import { ListPager } from "@/components/list-pager";
import { PageHeader } from "@/components/page-header";
import { useEventsPaginated } from "@/hooks/use-event";
import { useSemesterOptions } from "@/hooks/use-semesters";
import { ApiRequestError } from "@/lib/api/errors";
import type { EffectiveRegistrationStatus } from "@/lib/api-types";
import { LIFECYCLE_VIEWS, type LifecycleView } from "@/app/events/lifecycle-views";

const REGISTRATION_FILTERS: EffectiveRegistrationStatus[] = ["open", "not_open", "closed", "none"];
const PAGE_SIZE_OPTIONS = ["12", "24", "48"] as const;

type View = "table" | "cards";
const VIEW_KEY = "events.view";

/** The desktop layout the admin last picked; phones always get rows. */
function useView(): [View, (v: View) => void] {
  const [view, setView] = React.useState<View>("table");
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      if (saved === "table" || saved === "cards") setView(saved);
    } catch {
      // Storage blocked: stay on the table.
    }
  }, []);
  return [
    view,
    (v) => {
      setView(v);
      try {
        localStorage.setItem(VIEW_KEY, v);
      } catch {
        // Not remembered; still switches.
      }
    },
  ];
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export function EventsContent({ initialView = "all" }: { initialView?: LifecycleView }) {
  const t = useTranslations("events");
  const semesterOptions = useSemesterOptions();

  const [lifecycleView, setLifecycleView] = React.useState<LifecycleView>(initialView);
  const [registrationFilter, setRegistrationFilter] = React.useState<"all" | EffectiveRegistrationStatus>("all");
  const [semester, setSemester] = React.useState("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(12);
  const [view, setView] = useView();
  // One clock for every relative day and next step on the page.
  const [now] = React.useState(() => Date.now());

  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);

  // Any filter change means a different result set - go back to page one so a
  // narrower filter can't leave you on a page that no longer exists.
  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, semester, lifecycleView, registrationFilter, pageSize]);

  const activeView = LIFECYCLE_VIEWS.find((v) => v.id === lifecycleView) ?? LIFECYCLE_VIEWS[0];

  const { data, isPending, isError, error, isPlaceholderData } = useEventsPaginated({
    page,
    pageSize,
    semester: semester === "all" ? undefined : semester,
    status: activeView.query.status,
    phase: activeView.query.phase,
    registrationStatus: registrationFilter === "all" ? undefined : registrationFilter,
    search: debouncedSearch || undefined,
    excludeCustom: true,
  });

  const events = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageCount = data?.total_pages ?? 0;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const hasFilters =
    debouncedSearch.length > 0 ||
    semester !== "all" ||
    lifecycleView !== "all" ||
    registrationFilter !== "all";

  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[1400px] flex-col gap-4">
      <PageHeader title={t("title")} description={t("subtitle")}>
        <Button asChild>
          <Link href="/events/create">
            <CalendarPlus />
            {t("create")}
          </Link>
        </Button>
      </PageHeader>

      {/* The stages an event goes through: one row that scrolls sideways on phones. */}
      <div
        role="tablist"
        aria-label={t("views.label")}
        className="no-scrollbar -mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0"
      >
        {LIFECYCLE_VIEWS.map((item) => {
          const active = lifecycleView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setLifecycleView(item.id)}
              className={`focus-visible:outline-ring inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-bold whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:h-10 ${
                active ? "bg-primary text-primary-foreground" : "bg-surface-2 text-ink-2 hover:bg-surface-3"
              }`}
            >
              {t(`views.${item.id}`)}
              {active && total > 0 ? <span className="tabular text-[13px] font-medium opacity-75">{total}</span> : null}
            </button>
          );
        })}
      </div>

      <section className="bg-card border-line overflow-hidden rounded-xl border">
      <FilterBar
        inCard
        search={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={t("searchName")}
        trailing={
          <>
            <span className="tabular max-md:hidden">{t("showingRange", { from, to, count: total })}</span>
            <div role="radiogroup" aria-label={t("view.label")} className="bg-surface-3 dark:bg-surface-2 hidden gap-0.5 rounded-2xl p-1 md:flex">
              {(
                [
                  ["table", Rows3],
                  ["cards", LayoutGrid],
                ] as const
              ).map(([value, Icon]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={view === value}
                  title={t(`view.${value}`)}
                  onClick={() => setView(value)}
                  className={`focus-visible:outline-ring grid h-8 w-10 place-items-center rounded-[12px] outline-none focus-visible:outline-2 ${
                    view === value ? "bg-card dark:bg-surface-3 text-foreground shadow-[var(--e1)]" : "text-ink-2 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span className="sr-only">{t(`view.${value}`)}</span>
                </button>
              ))}
            </div>
          </>
        }
      >
        <Select value={semester} onValueChange={setSemester}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder={t("filters.semester")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("allSemesters")}</SelectItem>
            {semesterOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={registrationFilter}
          onValueChange={(value) => setRegistrationFilter(value as "all" | EffectiveRegistrationStatus)}
        >
          <SelectTrigger className="w-full sm:w-[190px]" aria-label={t("registrationFilter")}>
            <SelectValue placeholder={t("registrationFilter")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("allRegistration")}</SelectItem>
            {REGISTRATION_FILTERS.map((reg) => (
              <SelectItem key={reg} value={reg}>
                {t(`registration.${reg}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterBar>

      {isError ? (
        <Alert variant="destructive" className="m-4 w-auto">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription>
            {error?.message || t("loadFailedDescription")}
            {error instanceof ApiRequestError && error.isServerError && (
              <span className="mt-1 block">{t("serverUnavailable")}</span>
            )}
          </AlertDescription>
        </Alert>
      ) : isPending ? (
        <ul className="flex flex-col" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="border-line flex items-start gap-3 border-b px-4 py-3 last:border-b-0">
              <Skeleton className="aspect-[4/5] w-10 rounded-[10px]" />
              <div className="flex flex-1 flex-col gap-2 pt-1">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3 w-2/5" />
                <Skeleton className="h-6 w-32" />
              </div>
            </li>
          ))}
        </ul>
      ) : events.length === 0 ? (
        <Empty className="border-0">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarDays />
            </EmptyMedia>
            <EmptyTitle>{t("noneFound")}</EmptyTitle>
            <EmptyDescription>{hasFilters ? t("noneMatch") : t("noneMatchSemester")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/events/create">
                <CalendarPlus />
                {t("createNew")}
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className={`transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}>
          {/* Phones: rows. md up: the table, or the posters. */}
          <ul className="flex flex-col md:hidden">
            {events.map((event) => (
              <EventRow key={event.id} event={event} now={now} />
            ))}
          </ul>
          <div className="max-md:hidden">
            {view === "table" ? (
              <EventsTable events={events} now={now} />
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-x-5 gap-y-7 p-5">
                {events.map((event) => (
                  <EventPosterTile key={event.id} event={event} now={now} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      </section>

      {!isError && total > 0 && (
        <ListPager
          page={page}
          pageCount={pageCount}
          onPageChange={setPage}
          pageSize={pageSize}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageSizeChange={setPageSize}
        />
      )}
    </div>
  );
}
