"use client";

import * as React from "react";
import { Award, CheckCircle, ChevronDown, Loader2, MailPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { FloodCard } from "@/components/flood-card";
import { SectionHead } from "@/components/gdg";
import type { Gender } from "@/lib/api-types";
import { useAuth } from "@clerk/nextjs";
import { config } from "@/lib/config";
import { useApi } from "@/lib/api/client";
import { parseSSEStream } from "@/lib/sse";
import { EmailJobStatusCard } from "@/components/email-job-status-card";
import { MemberDetailsTrigger } from "@/components/member-details";
import { SendCustomEmailDialog } from "./send-custom-email-dialog";

import { useTranslations } from "next-intl";
import { useFormatters } from "@/lib/format";

export interface CertificateEmailLog {
  id: number;
  member_name: string;
  member_email: string;
  sent_at: string;
  from_address: string;
}

export interface EligibleMember {
  id: number;
  name: string;
  email: string;
  gender: Gender;
}

export interface CertificateEligibility {
  eligible_count: number;
  eligible_members: EligibleMember[];
  sent_count: number;
}

/** Certificates for whoever attended every day: how many still wait for theirs, the button that sends them, and who has got one. */
export function CertificatesCard({ eventId }: { eventId: number }) {
  const api = useApi();
  // The log stream is an EventSource-style fetch that needs the raw bearer token.
  const { getToken } = useAuth();
  const t = useTranslations("attendance.certificateTab");
  const fmt = useFormatters();
  const [data, setData] = React.useState<CertificateEligibility | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSending, setIsSending] = React.useState(false);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [logs, setLogs] = React.useState<CertificateEmailLog[]>([]);
  const [isCustomEmailOpen, setIsCustomEmailOpen] = React.useState(false);
  const [activeJob, setActiveJob] = React.useState<{ jobId: number | null | undefined; total: number } | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    try {
      setData(await api.certificates.eligibleCount(eventId));
    } catch {
      // Leaves the previous count on screen; the send button reports its own
      // failures, which is where an admin actually needs to see one.
    } finally {
      setIsLoading(false);
    }
  }, [api, eventId]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!cancelled) await loadData();
    })();
    return () => { cancelled = true; };
  }, [loadData]);

  const startStream = React.useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }

    const token = await getToken();
    if (!token) return;

    const ac = new AbortController();
    abortRef.current = ac;
    setIsStreaming(true);

    try {
      const res = await fetch(
        `${config.backendApiUrl}/emails/certificate-event/logs/stream/${eventId}`,
        {
          signal: ac.signal,
          headers: {
            Accept: "text/event-stream",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!res.ok || !res.body) {
        setIsStreaming(false);
        return;
      }

      parseSSEStream(
        res.body.getReader(),
        (event, eventData) => {
          if (event === "log") {
            try {
              const log: CertificateEmailLog = JSON.parse(eventData);
              setLogs((prev) => {
                if (prev.some((l) => l.id === log.id)) return prev;
                return [log, ...prev];
              });
            } catch {}
          }
        },
        () => {
          if (!ac.signal.aborted) setIsStreaming(false);
        },
        () => {
          if (!ac.signal.aborted) setIsStreaming(false);
        },
        ac.signal,
      );
    } catch {
      if (!ac.signal.aborted) setIsStreaming(false);
    }
  }, [eventId, getToken]);

  React.useEffect(() => {
    if (data && data.sent_count > 0) {
      startStream();
    }
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [data, startStream]);

  const handleSend = async () => {
    setIsSending(true);
    try {
      const started = await api.certificates.sendForEvent(eventId);
      toast.success(t("generationInitiated"));
      setActiveJob({ jobId: started.job_id, total: started.recipient_count });
      startStream();
      setTimeout(() => loadData(), 3000);
    } catch (error) {
      toast.error(t("sendFailed"), {
        description: error instanceof Error ? error.message : t("unknownError"),
      });
    } finally {
      setIsSending(false);
    }
  };

  const formatSentAt = (sentAt: string) => {
    try {
      return fmt.dateTime(sentAt);
    } catch {
      return sentAt;
    }
  };

  const sentCount = data?.sent_count ?? 0;

  const notSentMembers = React.useMemo(
    () => data?.eligible_members ?? [],
    [data?.eligible_members],
  );
  const notSentCount = notSentMembers.length;

  const customEmailRecipients = React.useMemo(
    () =>
      notSentMembers.map((member) => ({
        name: member.name,
        email: member.email,
        gender: member.gender,
        member_id: member.id,
      })),
    [notSentMembers],
  );

  const custom = (
    <Button variant="outline" onClick={() => setIsCustomEmailOpen(true)}>
      <MailPlus />
      {t("sendCustomEmail")}
    </Button>
  );

  return (
    <>
      {activeJob ? <EmailJobStatusCard jobId={activeJob.jobId} itemKey="certificate" totalHint={activeJob.total} /> : null}

      {!data ? (
        isLoading ? (
          <Skeleton className="h-28 w-full rounded-4xl" />
        ) : (
          <section className="panel flex flex-wrap items-center justify-between gap-3">
            <p className="text-[15px]">{t("loadFailed")}</p>
            <Button variant="outline" onClick={() => void loadData()}>
              {t("retry")}
            </Button>
          </section>
        )
      ) : notSentCount && !activeJob ? (
        <FloodCard tone="yellow" aria-labelledby="certificates" className="flex flex-col gap-4 p-5 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
            <span aria-hidden="true" className="bg-primary text-primary-foreground grid size-12 shrink-0 place-items-center rounded-full">
              <Award className="size-6" strokeWidth={2.2} />
            </span>
            <h2 id="certificates" className="min-w-0 flex-1 basis-56 text-[20px] leading-snug font-black text-balance">
              {t("owed", { count: notSentCount })}
            </h2>
            <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:flex-col">
              <Button size="xl" onClick={handleSend} disabled={isSending}>
                {isSending ? <Loader2 className="animate-spin" /> : null}
                {t(isSending ? "sending" : "send")}
              </Button>
              <Button variant="outline" size="xl" onClick={() => setIsCustomEmailOpen(true)}>
                {t("sendCustomEmail")}
              </Button>
            </div>
          </div>
          <Collapsible>
            <CollapsibleTrigger className="group focus-visible:outline-ring flex min-h-11 items-center gap-1.5 rounded-md text-[15px] font-bold outline-none focus-visible:outline-2">
              {t("whoOwed")}
              <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="grid max-h-72 grid-cols-1 gap-x-6 overflow-y-auto overscroll-contain sm:grid-cols-2">
                {notSentMembers.map((member) => (
                  <li key={member.id} className="flex min-h-10 items-center text-[15px]">
                    <MemberDetailsTrigger member={member} />
                  </li>
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        </FloodCard>
      ) : null}

      {data && (sentCount || logs.length || !notSentCount) ? (
        <section aria-labelledby="certificates-sent" className="panel">
          <SectionHead id="certificates-sent" title={t("title")} action={!notSentCount && sentCount ? custom : undefined} />
          {sentCount || logs.length ? (
            <Collapsible>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-green-ink flex items-center gap-2 text-[16px] font-bold">
                  <CheckCircle className="size-5" aria-hidden="true" />
                  {t("sent", { count: Math.max(logs.length, sentCount) })}
                </p>
                {logs.length ? (
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" size="sm" className="group">
                      {t("whoSent")}
                      <ChevronDown className="transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
                    </Button>
                  </CollapsibleTrigger>
                ) : isStreaming ? (
                  <Loader2 className="text-ink-3 size-4 animate-spin" aria-hidden="true" />
                ) : null}
              </div>
              <CollapsibleContent>
                <ul className="mt-2 max-h-80 overflow-y-auto overscroll-contain">
                  {logs.map((log) => (
                    <li key={log.id} className="border-line flex items-center justify-between gap-3 border-t py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-bold">
                          <bdi>{log.member_name}</bdi>
                        </p>
                        <p className="text-ink-2 truncate text-[14px]">
                          <bdi>{log.member_email}</bdi>
                        </p>
                      </div>
                      <span className="text-ink-2 tabular shrink-0 text-[13px]">{formatSentAt(log.sent_at)}</span>
                    </li>
                  ))}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          ) : (
            <p className="text-ink-2 text-[15px]">{t("nobody")}</p>
          )}
        </section>
      ) : null}

      <SendCustomEmailDialog
        open={isCustomEmailOpen}
        onOpenChange={setIsCustomEmailOpen}
        eventId={eventId}
        recipients={customEmailRecipients}
        onSent={(jobId, total) => setActiveJob({ jobId, total })}
      />
    </>
  );
}
