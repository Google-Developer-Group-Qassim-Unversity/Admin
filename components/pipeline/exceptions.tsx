"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, X } from "lucide-react";
import { toast } from "sonner";

import { SectionHead } from "@/components/gdg";
import { useJourneyWords } from "@/components/journey";
import { useDepartmentName } from "@/components/pipeline/shared";
import { StatePill } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { useAnswerException, useBookingExceptions, useWithdrawException } from "@/hooks/use-booking-exceptions";
import { useTimeAgo } from "@/lib/format";
import type { BookingException } from "@/lib/pipeline-types";
import { cn } from "@/lib/utils";

/**
 * Departments asking for a day that is too soon or closed. `answering`: the
 * ones the reader can answer, painted, with both answers on the row. Otherwise
 * what the reader's own departments asked for and what came back.
 */
export function ExceptionsList({ answering = false }: { answering?: boolean }) {
  const t = useTranslations("booking.exceptions");
  const { data } = useBookingExceptions({ pending: answering });
  const items = (data ?? []).filter((x) => x.can_answer === answering && (answering || x.status !== "withdrawn")).slice(0, answering ? undefined : 5);
  const [shown, setShown] = React.useState(false);
  if (!items.length) return null;

  if (answering) {
    const title = t("answerTitle", { count: items.length });
    return (
      <Card aria-labelledby="exceptions-answer" className="bg-blue-wash rounded-4xl border-transparent">
        <h2 id="exceptions-answer" className="text-[19px] leading-tight font-extrabold max-lg:text-[17px]">
          <span className="max-lg:hidden">{title}</span>
          {/* On a phone one line, so the calendar stays in sight. */}
          <button type="button" aria-expanded={shown} onClick={() => setShown((v) => !v)} className="focus-visible:outline-ring -my-2 flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg text-start focus-visible:outline-2 lg:hidden">
            {title}
            <ChevronDown className={cn("size-5 shrink-0 transition-transform motion-reduce:transition-none", shown && "rotate-180")} aria-hidden="true" />
          </button>
        </h2>
        <ul className={cn("flex flex-col gap-2.5 pt-3", !shown && "max-lg:hidden")}>
          {items.map((x) => (
            <Answer key={x.id} item={x} />
          ))}
        </ul>
      </Card>
    );
  }
  return (
    <section aria-labelledby="exceptions-mine">
      <SectionHead id="exceptions-mine" title={t("mineTitle")} />
      <Card as="div" flush>
        <ul>
          {items.map((x) => (
            <Asked key={x.id} item={x} />
          ))}
        </ul>
      </Card>
    </section>
  );
}

function Answer({ item: x }: { item: BookingException }) {
  const t = useTranslations("booking.exceptions");
  const departmentName = useDepartmentName();
  const words = useJourneyWords();
  const timeAgo = useTimeAgo();
  const answer = useAnswerException();
  const [declining, setDeclining] = React.useState(false);
  const [note, setNote] = React.useState("");
  const send = async (approve: boolean) => {
    try {
      await answer.mutateAsync({ id: x.id, approve, note });
      toast.success(t(approve ? "approved" : "declined"));
      setDeclining(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };
  return (
    <li className="bg-surface flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl p-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-[17px] leading-snug font-extrabold">
          <bdi>{departmentName(x.department)}</bdi> {t("wants", { day: words.dates(x.dates, { weekdays: true }) })}
        </p>
        <p className="mt-0.5 text-[15px] leading-relaxed">
          <bdi>{x.reason}</bdi>
        </p>
        <p className="text-ink-2 mt-0.5 text-[14px]">
          <bdi>{x.requested_by.name}</bdi>، {timeAgo(x.requested_at)}
        </p>
      </div>
      <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
        <Button onClick={() => send(true)} disabled={answer.isPending}>
          <Check />
          {t("approve")}
        </Button>
        <Button variant="ghost" onClick={() => setDeclining(true)} disabled={answer.isPending}>
          <X />
          {t("decline")}
        </Button>
      </div>
      <Dialog open={declining} onOpenChange={setDeclining}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("declineTitle")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`note-${x.id}`}>{t("note")}</Label>
            <Textarea id={`note-${x.id}`} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclining(false)}>
              {t("back")}
            </Button>
            <Button variant="danger" onClick={() => send(false)} disabled={answer.isPending}>
              {t("declineSend")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}

const TONE = { pending: "blue", approved: "green", declined: "red", withdrawn: "gray" } as const;

function Asked({ item: x }: { item: BookingException }) {
  const t = useTranslations("booking.exceptions");
  const words = useJourneyWords();
  const withdraw = useWithdrawException();
  const onWithdraw = async () => {
    try {
      await withdraw.mutateAsync(x.id);
      toast.success(t("withdrawn"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };
  return (
    <li className="border-line flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3.5 last:border-b-0 sm:px-5">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-[16px] font-extrabold">{words.dates(x.dates, { weekdays: true })}</p>
        <p className="text-ink-2 text-[14px]">
          <bdi>{x.answer || x.reason}</bdi>
        </p>
      </div>
      <StatePill tone={TONE[x.status]}>{t(`status.${x.status}`)}</StatePill>
      {x.can_withdraw && x.status === "pending" ? (
        <Button variant="ghost" size="sm" onClick={onWithdraw} disabled={withdraw.isPending}>
          {t("withdraw")}
        </Button>
      ) : null}
      {x.request_id ? (
        <Button asChild variant="outline" size="sm">
          <Link href={`/pipeline/requests/${x.request_id}`}>{t("open")}</Link>
        </Button>
      ) : null}
    </li>
  );
}
