"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { PageHeader } from "@/components/page-header";
import { ProjectEvents } from "@/components/projects/project-events";
import { ProjectNumbers } from "@/components/projects/project-numbers";
import { ProjectQueue } from "@/components/projects/project-queue";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

const VIEWS = ["projects", "events", "numbers"] as const;

/**
 * The gallery's back room: the projects members sent (the ones waiting first),
 * which events take projects, and how it is all going. The view is in the URL.
 */
export default function ProjectsPage() {
  return (
    // useSearchParams needs a Suspense boundary for the static build.
    <Suspense fallback={<Skeleton className="h-60 w-full" />}>
      <ProjectsContent />
    </Suspense>
  );
}

function ProjectsContent() {
  const t = useTranslations("projects");
  const router = useRouter();
  const pathname = usePathname();
  const requested = useSearchParams().get("view");
  const view = VIEWS.find((value) => value === requested) ?? "projects";

  return (
    <div className="flex w-full max-w-[1100px] flex-col gap-5">
      <PageHeader
        title={t("title")}
        description={
          <SegmentedControl
            className="sm:max-w-[420px]"
            label={t("views.label")}
            value={view}
            onValueChange={(value) => router.replace(value === "projects" ? pathname : `${pathname}?view=${value}`, { scroll: false })}
            options={VIEWS.map((value) => ({ value, label: t(`views.${value}`) }))}
          />
        }
      />
      {view === "numbers" ? <ProjectNumbers /> : view === "events" ? <ProjectEvents /> : <ProjectQueue />}
    </div>
  );
}
