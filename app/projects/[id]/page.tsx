"use client";

import * as React from "react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, ExternalLink, FolderGit2, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { FloodCard } from "@/components/flood-card";
import { FormActions } from "@/components/form-actions";
import { Fact, RowsSkeleton } from "@/components/gdg";
import { HistoryList, type HistoryEntry } from "@/components/history-list";
import { ListCard } from "@/components/list-card";
import { PageHeader } from "@/components/page-header";
import { DecisionDialog, DeleteProjectDialog } from "@/components/projects/decision-dialogs";
import { LoadError } from "@/components/projects/load-error";
import { ProjectText } from "@/components/projects/project-text";
import { PROJECT_TONE, StatePill } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useProject, useProjectChange, type ProjectChange } from "@/hooks/use-projects";
import type { AdminProject } from "@/lib/api-types";
import { ApiRequestError, errorMessage } from "@/lib/api/errors";
import { config } from "@/lib/config";
import { useFormatters, useTimeAgo } from "@/lib/format";

/** The backend's refusals that a reviewer can run into, in their language. */
const REFUSALS = ["project_changed", "project_not_pending", "own_project", "project_not_published"] as const;

function useRefusal() {
  const t = useTranslations("projects");
  return (error: unknown) => {
    const code = REFUSALS.find((value) => error instanceof ApiRequestError && error.code === value);
    return code ? t(`refused.${code}`) : errorMessage(error, t("saveFailed"));
  };
}

/** One project as its reviewer reads it: what it says, then approve it or send it back. */
export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations("projects");
  const query = useProject(id);
  const back = { href: "/projects", label: t("backToList") };

  if (query.isPending) {
    return (
      <ListCard className="px-4" aria-busy="true">
        <RowsSkeleton rows={5} />
      </ListCard>
    );
  }
  if (!query.data) {
    const missing = query.error instanceof ApiRequestError && query.error.isNotFound;
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={t("title")} back={back} />
        <LoadError title={t(missing ? "notFound" : "projectLoadFailed")} retry={() => void query.refetch()} busy={query.isFetching} />
      </div>
    );
  }
  return <Project project={query.data} back={back} />;
}

function Project({ project, back }: { project: AdminProject; back: { href: string; label: string } }) {
  const t = useTranslations("projects");
  const refusal = useRefusal();
  const change = useProjectChange(project.id);
  const [asking, setAsking] = React.useState<"approve" | "reject" | null>(null);

  const apply = (next: ProjectChange, done: string) =>
    change.mutate(next, {
      onSuccess: () => {
        toast.success(done);
        setAsking(null);
      },
      onError: (error) => {
        toast.error(refusal(error));
        // What they read is out of date: close the question and let them read it again.
        if (error instanceof ApiRequestError && error.status === 409) setAsking(null);
      },
    });

  const decide = (
    <>
      <Button onClick={() => setAsking("approve")}>
        <Check />
        {t("approve")}
      </Button>
      <Button variant="outline" onClick={() => setAsking("reject")}>
        <Undo2 className="rtl:-scale-x-100" />
        {t("reject")}
      </Button>
    </>
  );

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-5">
      <PageHeader title={project.name} back={back} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-1">
          <State project={project}>{project.can.review ? <div className="hidden gap-2 lg:flex">{decide}</div> : null}</State>
          <Body project={project} />
        </div>
        <aside className="flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-start-1">
          <Facts project={project} />
          <Controls project={project} change={change} apply={apply} />
          <History project={project} />
        </aside>
      </div>
      {project.can.review ? <FormActions className="lg:hidden">{decide}</FormActions> : null}

      <DecisionDialog
        kind={asking}
        project={project}
        busy={change.isPending}
        onClose={() => setAsking(null)}
        onApprove={() => apply({ kind: "approve", version: project.version }, t("approved"))}
        onReject={(reason) => apply({ kind: "reject", version: project.version, reason }, t("rejected"))}
      />
    </div>
  );
}

/** Where the project stands. It is a block of colour only while it waits on the reader. */
function State({ project, children }: { project: AdminProject; children: React.ReactNode }) {
  const t = useTranslations("projects");
  const timeAgo = useTimeAgo();
  const last = project.reviews.at(-1);

  if (project.can.review && last) {
    return (
      <FloodCard tone="yellow" className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <h2 className="text-[21px] leading-snug font-black">{t("state.yours")}</h2>
          <p className="text-ink-2 text-[15px]">
            {t(last.round > 1 ? "state.sentAgain" : "state.sent", { ago: timeAgo(last.submitted_at), round: last.round })}
          </p>
        </div>
        {children}
      </FloodCard>
    );
  }
  const state = project.is_hidden ? "hidden" : project.status;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <StatePill tone={project.is_hidden ? "gray" : PROJECT_TONE[project.status]}>{t(`status.${state}`)}</StatePill>
      {project.edited_at ? <span className="text-ink-2 text-[14px]">{t("editedAgo", { ago: timeAgo(project.edited_at) })}</span> : null}
      {project.status === "approved" && !project.is_hidden ? (
        <Button asChild variant="outline" size="sm" className="ms-auto">
          <a href={`${config.memberAppUrl}/projects/${project.id}`} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            {t("openPublic")}
          </a>
        </Button>
      ) : null}
    </div>
  );
}

function Body({ project }: { project: AdminProject }) {
  const t = useTranslations("projects");
  return (
    <article className="bg-card border-line flex flex-col gap-6 rounded-xl border p-4 sm:p-6">
      {project.images.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {project.images.map((image, index) => (
            <li key={image.id} className="bg-surface-2 rounded-lg sm:first:col-span-2">
              <a href={image.url} target="_blank" rel="noopener noreferrer" className="focus-visible:outline-ring block rounded-lg outline-none focus-visible:outline-2">
                <Image
                  src={image.url}
                  alt={t("imageAlt", { number: index + 1 })}
                  width={image.width}
                  height={image.height}
                  sizes="(min-width: 1024px) 800px, 100vw"
                  className="mx-auto max-h-[460px] w-auto rounded-lg object-contain"
                />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <ProjectText html={project.content_html} />
      {project.references.length || project.github_url ? (
        <section aria-labelledby="links" className="border-line flex flex-col gap-1 border-t pt-4">
          <h2 id="links" className="text-[19px] font-extrabold">
            {t("links")}
          </h2>
          <ul>
            {project.github_url ? (
              <li>
                <OutsideLink href={project.github_url} icon={<FolderGit2 className="size-4 shrink-0" aria-hidden="true" />}>
                  {t("code")}
                </OutsideLink>
              </li>
            ) : null}
            {project.references.map((reference) => (
              <li key={reference.url}>
                <OutsideLink href={reference.url} icon={<ExternalLink className="size-4 shrink-0" aria-hidden="true" />}>
                  {reference.label}
                </OutsideLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}

/** A link a member wrote. The address shows next to its words, so the reviewer sees where it goes. */
function OutsideLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="group flex min-h-11 flex-wrap items-center gap-x-2 text-[15px]">
      <span className="text-blue inline-flex items-center gap-2 font-bold underline-offset-4 group-hover:underline">
        {icon}
        <bdi>{children}</bdi>
      </span>
      <bdi dir="ltr" className="text-ink-2 max-w-full truncate text-[14px]">
        {href}
      </bdi>
    </a>
  );
}

function Facts({ project }: { project: AdminProject }) {
  const t = useTranslations("projects");
  const locale = useLocale();
  const fmt = useFormatters();
  const last = project.reviews.at(-1);
  const profile = (id: number | null, name: string) =>
    id === null ? (
      <bdi>{name}</bdi>
    ) : (
      <a href={`${config.memberAppUrl}/members/${id}`} target="_blank" rel="noopener noreferrer" className="hover:text-blue underline-offset-4 hover:underline">
        <bdi>{name}</bdi>
      </a>
    );
  return (
    <dl className="bg-card border-line grid grid-cols-[max-content_1fr] rounded-xl border px-4 py-2 [&>:nth-last-child(-n+2)]:border-b-0">
      <Fact term={t("facts.owner")}>{profile(project.owner.id, project.owner_full_name)}</Fact>
      {project.teammates.length ? (
        <Fact term={t("facts.teammates")}>
          <ul className="flex flex-col gap-1">
            {project.teammates.map((mate, index) => (
              <li key={mate.id ?? `gone-${index}`}>{profile(mate.id, mate.name)}</li>
            ))}
          </ul>
        </Fact>
      ) : null}
      <Fact term={t("facts.event")}>
        <bdi>{project.event.name}</bdi>
      </Fact>
      {project.department ? <Fact term={t("facts.department")}>{locale === "ar" ? project.department.ar_name : project.department.name}</Fact> : null}
      <Fact term={t("facts.type")}>{t(`types.${project.type}`)}</Fact>
      {last ? (
        <Fact term={t("facts.sent")}>
          <span className="tabular">{fmt.dateTime(last.submitted_at)}</span>
        </Fact>
      ) : null}
    </dl>
  );
}

/** What can be done with a published project, by whoever may do it. */
function Controls({
  project,
  change,
  apply,
}: {
  project: AdminProject;
  change: ReturnType<typeof useProjectChange>;
  apply: (next: ProjectChange, done: string) => void;
}) {
  const t = useTranslations("projects");
  const router = useRouter();
  const [deleting, setDeleting] = React.useState(false);
  const { can } = project;
  // The switch moves with the click and goes back if the change is refused.
  const next = change.isPending ? change.variables : null;
  const visible = next?.kind === "hidden" ? !next.hidden : !project.is_hidden;
  const featured = next?.kind === "featured" ? next.featured : project.is_featured;
  if (!can.hide && !can.feature && !can.delete) return null;

  return (
    <section aria-label={t("controls")} className="bg-card border-line divide-line divide-y rounded-xl border px-4">
      {can.hide ? (
        <div className="flex min-h-14 items-center justify-between gap-4">
          <Label htmlFor="visible" className="flex-1 py-4 text-[15px]">
            {t("visible")}
          </Label>
          <Switch
            id="visible"
            checked={visible}
            disabled={change.isPending}
            onCheckedChange={(checked) => apply({ kind: "hidden", hidden: !checked }, t(checked ? "shown" : "hidden"))}
          />
        </div>
      ) : null}
      {can.feature ? (
        <div className="flex min-h-14 items-center justify-between gap-4">
          <Label htmlFor="featured" className="flex-1 py-4 text-[15px]">
            {t("feature")}
          </Label>
          <Switch
            id="featured"
            checked={featured}
            disabled={change.isPending}
            onCheckedChange={(checked) => apply({ kind: "featured", featured: checked }, t(checked ? "nowFeatured" : "notFeatured"))}
          />
        </div>
      ) : null}
      {can.delete ? (
        <div className="py-3">
          <Button variant="destructive" size="sm" onClick={() => setDeleting(true)}>
            {t("delete")}
          </Button>
          <DeleteProjectDialog project={project} open={deleting} onOpenChange={setDeleting} onDeleted={() => router.replace("/projects")} />
        </div>
      ) : null}
      {change.isPending ? (
        <span role="status" className="sr-only">
          {t("saving")}
        </span>
      ) : null}
    </section>
  );
}

function History({ project }: { project: AdminProject }) {
  const t = useTranslations("projects");
  const entries = project.reviews
    .flatMap((round): HistoryEntry[] => [
      { at: round.submitted_at, actor: project.owner_full_name, text: t(round.round > 1 ? "history.sentAgain" : "history.sent"), tone: "neutral" },
      ...(round.decision && round.decided_at
        ? [
            {
              at: round.decided_at,
              actor: round.decided_by ?? t("history.unknown"),
              text: t(`history.${round.decision}`),
              note: round.reason ?? undefined,
              tone: round.decision === "approved" ? ("green" as const) : ("red" as const),
            },
          ]
        : []),
    ])
    .reverse();
  if (!entries.length) return null;
  return <HistoryList id="history" title={t("history.title")} entries={entries} showAll={(count) => t("history.showAll", { count })} />;
}
