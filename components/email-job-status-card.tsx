"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Loader2, Mail, XCircle, type LucideIcon } from "lucide-react";

import { PartsBar, INK, IconTile, type StateTone } from "@/components/gdg";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useEmailJob } from "@/hooks/use-email-jobs";
import { useTranslations } from "next-intl";


interface EmailJobStatusCardProps {
  jobId: number | null | undefined;
  /** What one unit of the job is called - looks up manageEmails.jobStatus.nouns.{itemKey}. */
  itemKey: "certificate" | "email";
  /** recipient_count from the initial queue response, shown before the first poll resolves. */
  totalHint: number;
  /** Overrides the default "sending in the background" line while queued/running, e.g. to break down recipients. */
  description?: string;
  onGoToLogs?: () => void;
}

export function EmailJobStatusCard({
  jobId,
  itemKey,
  totalHint,
  description,
  onGoToLogs,
}: EmailJobStatusCardProps) {
  const t = useTranslations("jobStatus");
  const { data: job } = useEmailJob(jobId);

  const total = job?.total ?? totalHint;
  const noun = (n: number) => t(`nouns.${itemKey}`, { count: n });

  const viewLogs = onGoToLogs ? (
    <Button type="button" variant="outline" size="sm" onClick={onGoToLogs}>
      <Mail />
      {t("viewLogs")}
    </Button>
  ) : null;

  if (!jobId || !job || job.status === "queued" || job.status === "running") {
    return (
      <StatusShell
        tone="info"
        icon={Loader2}
        title={
          job?.status === "running"
            ? t("sending", { done: job.succeeded + job.failed, total, noun: noun(total) })
            : t("started", { total, noun: noun(total) })
        }
      >
        {job?.status === "running" ? (
          <JobCourse done={job.succeeded + job.failed} total={total} label={t("sending", { done: job.succeeded + job.failed, total, noun: noun(total) })} />
        ) : null}
        <p className="text-ink-2 text-[13px]">{description ?? t("sendingDescription")}</p>
        {viewLogs}
      </StatusShell>
    );
  }

  if (job.status === "succeeded") {
    return (
      <StatusShell
        tone="done"
        icon={CheckCircle2}
        title={t("allSent", { count: job.succeeded, noun: noun(job.succeeded) })}
      >
        {viewLogs}
      </StatusShell>
    );
  }

  if (job.status === "partial") {
    return (
      <StatusShell
        tone="waiting"
        icon={AlertTriangle}
        title={t("partialTitle", { succeeded: job.succeeded, failed: job.failed })}
      >
        <p className="text-ink-2 text-[13px]">{t("partialHint", { noun: noun(1) })}</p>
        {viewLogs}
      </StatusShell>
    );
  }

  return (
    <StatusShell tone="overdue" icon={XCircle} title={t("sendFailed")}>
      {job.error && <p className="text-ink-2 text-[13px] break-words">{job.error}</p>}
    </StatusShell>
  );
}

// Colour = state: in flight is blue (the server has it), done is green, a
// partial send waits on an admin to check who was missed (yellow), failed is red.
type Urgency = "info" | "done" | "waiting" | "overdue";

const TONE: Record<Urgency, StateTone> = { info: "blue", done: "green", waiting: "yellow", overdue: "red" };

/** A job's progress as twelve segments. */
export function JobCourse({ done, total, label }: { done: number; total: number; label: string }) {
  const SEGMENTS = 12;
  const filled = total > 0 ? Math.min(SEGMENTS, Math.round((done / total) * SEGMENTS)) : 0;
  return <PartsBar done={filled} total={SEGMENTS} label={label} className="w-full max-w-sm" />;
}

function StatusShell({
  tone,
  icon,
  title,
  children,
}: {
  tone: Urgency;
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
}) {
  const hasBody = React.Children.toArray(children).some(Boolean);
  const state = TONE[tone];
  return (
    <Card role="status" className="flex items-start gap-3 p-4">
      <IconTile tone={state} icon={icon} size="sm" className={tone === "info" ? "[&_svg]:motion-safe:animate-spin" : undefined} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
        <p className={`self-stretch text-sm font-bold ${INK[state]}`}>{title}</p>
        {hasBody ? children : null}
      </div>
    </Card>
  );
}
