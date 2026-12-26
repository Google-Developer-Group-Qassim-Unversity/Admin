"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { PageHeader } from "@/components/page-header";
import { ProjectEvents } from "@/components/projects/project-events";
import { ProjectNumbers } from "@/components/projects/project-numbers";
import { ProjectQueue } from "@/components/projects/project-queue";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
      <PageHeader title={t("title")} />
      <Tabs value={view} onValueChange={(value) => router.replace(value === "projects" ? pathname : `${pathname}?view=${value}`, { scroll: false })}>
        <TabsList aria-label={t("views.label")}>
          {VIEWS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`views.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={view}>{view === "numbers" ? <ProjectNumbers /> : view === "events" ? <ProjectEvents /> : <ProjectQueue />}</TabsContent>
      </Tabs>
    </div>
  );
}
