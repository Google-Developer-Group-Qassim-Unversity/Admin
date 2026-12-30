"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { FilterBar } from "@/components/filter-bar";
import { RowsSkeleton } from "@/components/gdg";
import { LoadError } from "@/components/projects/load-error";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { useProjectEvents, useSetProjectIntake } from "@/hooks/use-projects";
import { errorMessage } from "@/lib/api/errors";
import { useFormatters } from "@/lib/format";

/** Which events take projects. Courses and bootcamps do by themselves; the switch is for the rest, or to stop one. */
export function ProjectEvents() {
  const t = useTranslations("projects");
  const locale = useLocale();
  const fmt = useFormatters();
  const [search, setSearch] = React.useState("");
  const query = useProjectEvents(React.useDeferredValue(search.trim()));
  const intake = useSetProjectIntake();
  const saving = intake.isPending ? intake.variables : null;

  if (query.isLoadingError) {
    return <LoadError title={t("events.loadFailed")} retry={() => void query.refetch()} busy={query.isFetching} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ink-2 max-w-[70ch] text-[15px] text-pretty">{t("events.intro")}</p>
      <Card as="div" flush>
        <FilterBar inCard search={search} onSearchChange={setSearch} searchPlaceholder={t("events.search")} />
        {query.isPending ? (
          <div className="px-4" aria-busy="true">
            <RowsSkeleton rows={5} />
          </div>
        ) : query.data.length === 0 ? (
          <EmptyState size={search.trim() ? "line" : "row"}>{search.trim() ? t("events.noMatch") : t("events.empty")}</EmptyState>
        ) : (
          <ul className="divide-line divide-y">
            {query.data.map((event) => {
              const department = event.department ? (locale === "ar" ? event.department.ar_name : event.department.name) : null;
              const accepts = saving?.eventId === event.id ? saving.accepts : event.accepts_projects;
              const id = `takes-${event.id}`;
              return (
                <li key={event.id} className="flex min-h-16 items-center gap-4 px-4 py-3">
                  <label htmlFor={id} className="min-w-0 flex-1">
                    <span className="cut-name line-clamp-2 text-[16px] leading-snug font-bold"><bdi>{event.name}</bdi></span>
                    <span className="text-ink-2 mt-0.5 block text-[14px]">
                      {department ? (
                        <>
                          <bdi>{department}</bdi>
                          {t("comma")}
                        </>
                      ) : null}
                      <span className="tabular">{fmt.date(event.start_datetime)}</span>
                      {event.projects ? (
                        <>
                          {t("comma")}
                          {t("events.count", { count: event.projects })}
                        </>
                      ) : null}
                    </span>
                  </label>
                  <Switch
                    id={id}
                    checked={accepts}
                    disabled={!event.can_change || saving?.eventId === event.id}
                    onCheckedChange={(checked) =>
                      intake.mutate(
                        { eventId: event.id, accepts: checked },
                        {
                          onSuccess: () => toast.success(t(checked ? "events.opened" : "events.closed")),
                          onError: (error) => toast.error(errorMessage(error, t("saveFailed"))),
                        },
                      )
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
