"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ArrowRight, CircleCheck, Clock, Crown, ListTodo, PencilLine, Send } from "lucide-react";
import { toast } from "sonner";

import { DraftSaveStatus, useDraftSave } from "@/components/pipeline/draft-autosave";
import { useBehalfOf } from "@/components/pipeline/roles";
import { useDepartmentName } from "@/components/pipeline/shared";
import { Button } from "@/components/ui/button";
import { pipelineKeys, useResubmit, useSubmitRequest } from "@/hooks/use-pipeline";
import { isolate, useListFormat } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EventRequestDetail } from "@/lib/pipeline-types";

export type FormTab = "details" | "design" | "logistics";

/** Which tab a missing field lives on; `dates` lives on none. */
export function tabOf(field: string): FormTab | null {
  const prefix = field.split(".")[0];
  return prefix === "details" || prefix === "design" || prefix === "logistics" ? prefix : null;
}

export function useFieldLabel() {
  const tf = useTranslations("pipeline.fields");
  return (field: string) => {
    const key = field.replace(".", "_");
    return tf.has(key) ? tf(key) : field;
  };
}

/**
 * Sending, or resending after Design returned it: what is still typed goes in
 * first, then a check that nothing is missing. `onIncomplete` gets what is.
 */
export function useSend(request: EventRequestDetail, onIncomplete: (missing: string[]) => void) {
  const t = useTranslations("pipeline.submit");
  const tr = useTranslations("pipeline.review");
  const queryClient = useQueryClient();
  const submit = useSubmitRequest(request.id);
  const resubmit = useResubmit(request.id);
  const { flushAll, state } = useDraftSave();

  const send = async () => {
    // Anything still waiting to autosave goes in first, so submit checks what is on screen.
    if (!(await flushAll())) return;
    // The saves just refreshed the request; this render's copy may be older.
    const fresh = queryClient.getQueryData<EventRequestDetail>(pipelineKeys.request(request.id)) ?? request;
    if (fresh.missing.length) {
      onIncomplete(fresh.missing);
      toast.error(t("incomplete", { count: fresh.missing.length }));
      return;
    }
    try {
      if (request.stage === "returned") {
        await resubmit.mutateAsync();
        toast.success(tr("resubmitted"));
      } else {
        await submit.mutateAsync();
        toast.success(t("sent"));
      }
    } catch (error) {
      onIncomplete(request.missing);
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };
  return { send, busy: state === "saving" || submit.isPending || resubmit.isPending };
}

/** Good news where the missing fields were, and the one thing to do next. */
function FilledCard({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="bg-green-soft animate-handoff flex flex-col gap-4 rounded-xl p-4 sm:flex-row sm:items-center sm:px-5">
      <CircleCheck className="text-green-ink size-8 shrink-0 max-sm:hidden" strokeWidth={2.2} aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 id={id} className="text-[19px] leading-snug font-bold">
          {title}
        </h3>
        <p className="text-[14.5px] text-pretty">{body}</p>
      </div>
      {children}
    </section>
  );
}

/** Every form is filled in, so the request can go from whichever step the reader is on. */
export function AllFilled({ request, onIncomplete }: { request: EventRequestDetail; onIncomplete: (missing: string[]) => void }) {
  const t = useTranslations("pipeline.submit");
  const { send, busy } = useSend(request, onIncomplete);
  return (
    <FilledCard title={t("allFilled")} body={t("allFilledBody")}>
      <Button size="xl" className="shrink-0" onClick={send} disabled={busy}>
        <Send className="rtl:-scale-x-100" />
        {t("button")}
      </Button>
    </FilledCard>
  );
}

/**
 * This form is filled in and something else isn't: `left` names
 * what does and `next` the one to open, or none when only the dates are gone.
 */
export function PartFilled({ part, left, next, onGo }: { part: string; left: string[]; next: string | null; onGo: () => void }) {
  const t = useTranslations("pipeline.submit");
  const list = useListFormat();
  return (
    <FilledCard title={t("partFilled", { part })} body={next ? t("partFilledBody", { left: list(left) }) : t("partFilledDates")}>
      <Button size="xl" className="shrink-0" onClick={onGo}>
        {next ? t("partFilledGo", { next }) : t("partFilledPick")}
        <ArrowRight className="rtl:-scale-x-100" />
      </Button>
    </FilledCard>
  );
}

/**
 * The bar that follows a draft (or a returned request) down the page: whether
 * everything is saved, "Finish later", and Submit. Submit stays pressable when
 * something is missing - pressing it shows what, instead of a dead button.
 *
 * A draft is filled in one form at a time, so until the last form the bar
 * walks forward ("Next: Design brief") instead; once nothing is missing it offers
 * Submit from anywhere.
 */
export function DraftBar({
  request,
  onIncomplete,
  next,
}: {
  request: EventRequestDetail;
  onIncomplete: (missing: string[]) => void;
  /** The next form to fill in, when there is one after this. */
  next?: { label: string; onGo: () => void } | null;
}) {
  const t = useTranslations("pipeline.submit");
  const tr = useTranslations("pipeline.review");
  const router = useRouter();
  const { flushAll } = useDraftSave();
  const isReturned = request.stage === "returned";
  const { send, busy } = useSend(request, onIncomplete);
  const behalf = useBehalfOf({ kind: "department", department: request.department });
  const departmentName = useDepartmentName();

  const onFinishLater = async () => {
    if (!(await flushAll())) {
      toast.error(t("finishLaterFailed"));
      return;
    }
    toast.success(request.hold_expires_at ? t("finishLaterSavedHold") : t("finishLaterSaved"));
    router.push("/events");
  };

  const left = request.missing.length;

  // On a phone this is one line above the bottom bar, so the form keeps the
  // screen: a short count, Finish later and Submit. Wider screens get the full
  // sentence and the autosave status.
  return (
    <div data-action-bar="" className="bg-card border-line z-30 flex items-center gap-2 border-t px-3 py-2.5 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] md:sticky md:bottom-24 lg:bottom-4 md:gap-4 md:rounded-xl md:border-0 md:px-5 md:py-3 md:shadow-[var(--shadow-float)] md:ring-1 md:ring-line">
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {behalf ? (
          <p className="text-red-ink flex w-full min-w-0 items-center gap-1.5 text-[12.5px] font-bold">
            <Crown className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t("forDepartment", { name: isolate(departmentName(request.department)) })}</span>
          </p>
        ) : null}
        {left ? (
          <p className="text-yellow-ink flex min-w-0 items-center gap-1.5 text-[13px] font-bold md:gap-2 md:text-sm">
            <ListTodo className="size-[18px] shrink-0 max-md:hidden" />
            <span className="min-[360px]:whitespace-nowrap md:hidden">{t("leftShort", { count: left })}</span>
            <span className="max-md:hidden">{t("stillMissing", { count: left })}</span>
          </p>
        ) : (
          <p className={cn("flex min-w-0 items-center gap-1.5 text-[13px] font-bold md:gap-2 md:text-sm", !isReturned && "text-green-ink max-md:hidden")}>
            {isReturned ? <PencilLine className="size-[18px] shrink-0" /> : <CircleCheck className="size-[18px] shrink-0" />}
            {isReturned ? <span className="md:hidden">{t("returnedShort")}</span> : null}
            <span className="max-md:hidden">{t(isReturned ? "returnedReady" : "complete")}</span>
          </p>
        )}
        <span className="max-md:hidden">
          <DraftSaveStatus />
        </span>
      </div>
      <div className="flex shrink-0 gap-2">
        {!isReturned ? (
          <Button variant="outline" size="lg" className="max-md:h-11 max-md:px-3" onClick={onFinishLater} disabled={busy}>
            <Clock className="max-md:hidden" />
            {t("finishLater")}
          </Button>
        ) : null}
        {next && !isReturned && left ? (
          <Button size="lg" className="max-md:h-11 max-md:px-4" onClick={next.onGo}>
            <span className="md:hidden">{t("nextShort")}</span>
            <span className="max-md:hidden">{t("next", { station: next.label })}</span>
            <ArrowRight className="rtl:-scale-x-100" />
          </Button>
        ) : (
          <Button variant="default" size="lg" className="max-md:h-11 max-md:px-4" onClick={send} disabled={busy}>
            <Send className="rtl:-scale-x-100" />
            {isReturned ? tr("resubmit") : t("button")}
          </Button>
        )}
      </div>
    </div>
  );
}
