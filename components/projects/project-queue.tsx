"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { FilterBar } from "@/components/filter-bar";
import { Ghost } from "@/components/event-bits";
import { RowsSkeleton } from "@/components/gdg";
import { LIST_ROW, RowChevron } from "@/components/list-card";
import { ListPager } from "@/components/list-pager";
import { LoadError } from "@/components/projects/load-error";
import { StatePill } from "@/components/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { useProjectEvents, useProjects, useWaitingProjects, type ProjectListParams } from "@/hooks/use-projects";
import type { AdminProjectRow } from "@/lib/api-types";
import { useTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;
const ALL_EVENTS = "all";

const FILTERS = {
  pending: { status: "pending" },
  approved: { status: "approved", hidden: false },
  hidden: { hidden: true },
  rejected: { status: "rejected" },
} satisfies Record<string, ProjectListParams>;
type Filter = keyof typeof FILTERS;

/** The projects members sent. Someone who decides starts at the ones waiting, the longest wait on top. */
export function ProjectQueue() {
  const t = useTranslations("projects");
  const { can } = useAccess();
  const reviews = can("projects.review") || can("projects.review_all");
  const waiting = useWaitingProjects();
  const [picked, setPicked] = React.useState<Filter | null>(null);
  const [eventId, setEventId] = React.useState<number | null>(null);
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const term = React.useDeferredValue(search.trim());

  const filters = (Object.keys(FILTERS) as Filter[]).filter((value) => reviews || value === "approved" || value === "hidden");
  const filter = picked ?? filters[0];
  const query = useProjects({ ...FILTERS[filter], event_id: eventId ?? undefined, search: term || undefined, page, page_size: PAGE_SIZE });
  const events = useProjectEvents().data?.filter((event) => event.projects > 0) ?? [];
  const items = query.data?.items ?? [];
  const narrowed = term !== "" || eventId !== null;

  return (
    <div className="flex flex-col gap-4">
      <Toggle
        fit
        label={t("filterLabel")}
        value={filter}
        onValueChange={(value) => {
          setPicked(value);
          setPage(1);
        }}
        options={filters.map((value) => ({
          value,
          label: t(`filters.${value}`),
          count: value === "pending" ? waiting : undefined,
          mine: value === "pending",
        }))}
      />

      {query.isLoadingError ? (
        <LoadError title={t("loadFailed")} retry={() => void query.refetch()} busy={query.isFetching} />
      ) : (
        <Card as="div" flush>
          <FilterBar
            inCard
            search={search}
            onSearchChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            searchPlaceholder={t("search")}
          >
            {events.length > 1 ? (
              <Select
                value={eventId === null ? ALL_EVENTS : String(eventId)}
                onValueChange={(value) => {
                  setEventId(value === ALL_EVENTS ? null : Number(value));
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label={t("event")} className="w-full sm:w-[230px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_EVENTS}>{t("allEvents")}</SelectItem>
                  {events.map((event) => (
                    <SelectItem key={event.id} value={String(event.id)}>
                      <bdi>{event.name}</bdi>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </FilterBar>

          {query.isPending ? (
            <div className="px-4" aria-busy="true">
              <RowsSkeleton rows={4} />
            </div>
          ) : items.length === 0 ? (
            <EmptyState size={narrowed ? "line" : "row"}>{narrowed ? t("noMatch") : t(`empty.${filter}`)}</EmptyState>
          ) : (
            <ul className={cn("[&>li:last-child>a]:border-b-0", query.isPlaceholderData && "opacity-60")}>
              {items.map((project) => (
                <li key={project.id}>
                  <ProjectRow project={project} filter={filter} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {query.data && query.data.meta.total_pages > 1 ? (
        <ListPager page={page} pageCount={query.data.meta.total_pages} onPageChange={setPage} />
      ) : null}
    </div>
  );
}

function ProjectRow({ project, filter }: { project: AdminProjectRow; filter: Filter }) {
  const t = useTranslations("projects");
  const locale = useLocale();
  const timeAgo = useTimeAgo();
  const department = project.department ? (locale === "ar" ? project.department.ar_name : project.department.name) : null;
  const when = filter === "approved" ? project.published_at : project.submitted_at;

  return (
    <Link href={`/projects/${project.id}`} className={cn(LIST_ROW, "py-3")}>
      <span className="bg-surface-2 relative block h-14 w-[74px] shrink-0 overflow-hidden rounded-md">
        {project.cover ? (
          <Image src={project.cover.url} alt="" fill sizes="74px" className="object-cover" />
        ) : (
          <Ghost seed={project.department?.id} className="absolute inset-0" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="cut-name line-clamp-2 text-[16px] leading-snug font-bold"><bdi>{project.name}</bdi></span>
        <span className="text-ink-2 truncate text-[14px]">
          <bdi>{project.owner.name}</bdi>
          {t("comma")}
          <bdi>{project.event.name}</bdi>
          {department && department !== project.event.name ? (
            <span className="max-sm:hidden">
              {t("comma")}
              <bdi>{department}</bdi>
            </span>
          ) : null}
        </span>
        <span className="text-ink-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
          {when ? <span className="tabular">{t(filter === "approved" ? "publishedAgo" : "sentAgo", { ago: timeAgo(when) })}</span> : null}
          {filter === "pending" && project.round > 1 ? <StatePill tone="blue">{t("round", { round: project.round })}</StatePill> : null}
          {project.is_featured ? <StatePill tone="blue">{t("featured")}</StatePill> : null}
          {project.edited_at ? <StatePill tone="gray">{t("editedSince")}</StatePill> : null}
        </span>
      </span>
      <RowChevron />
    </Link>
  );
}
