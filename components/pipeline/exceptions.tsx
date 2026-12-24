"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import { toast } from "sonner";

import { FloodCard } from "@/components/flood-card";
import { SectionHead } from "@/components/gdg";
import { useJourneyWords } from "@/components/journey";
import { ListCard } from "@/components/list-card";
import { useDepartmentName } from "@/components/pipeline/shared";
import { StatePill } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAnswerException, useBookingExceptions, useWithdrawException } from "@/hooks/use-booking-exceptions";
import { useTimeAgo } from "@/lib/format";
import type { BookingException } from "@/lib/pipeline-types";

/**
 * Departments asking for a day that is too soon or closed. `answering`: the
 * ones the reader can answer, painted, with both answers on the row. Otherwise
 * what the reader's own departments asked for and what came back.
 */
export function ExceptionsList({ answering = false }: { answering?: boolean }) {
  const t = useTranslations("booking.exceptions");
  const { data } = useBookingExceptions({ pending: answering });
  const items = (data ?? []).filter((x) => x.can_answer === answering && (answering || x.status !== "withdrawn")).slice(0, answering ? undefined : 5);
  if (!items.length) return null;

  if (answering) {
    return (
      <FloodCard tone="blue" aria-labelledby="exceptions-answer" className="p-5 sm:p-6">
        <h2 id="exceptions-answer" className="pb-3 text-[23px] leading-tight font-black">
          {t("answerTitle", { count: items.length })}
        </h2>
        <ul className="flex flex-col gap-2.5">
          {items.map((x) => (
            <Answer key={x.id} item={x} />
          ))}
        </ul>
      </FloodCard>
    );
  }
  return (
    <section aria-labelledby="exceptions-mine">
      <SectionHead id="exceptions-mine" title={t("mineTitle")} />
      <ListCard>
        <ul>
          {items.map((x) => (
            <Asked key={x.id} item={x} />
          ))}
        </ul>
      </ListCard>
    </section>
  );
}

function useDates() {
  const words = useJourneyWords();
  return (x: BookingException) => (x.start_date === x.end_date ? words.day(x.start_date) : `${words.day(x.start_date)} - ${words.day(x.end_date)}`);
}

function Answer({ item: x }: { item: BookingException }) {
  const t = useTranslations("booking.exceptions");
  const departmentName = useDepartmentName();
  const dates = useDates();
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
    <li className="bg-surface flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[20px] p-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-[17px] leading-snug font-extrabold">
          <bdi>{departmentName(x.department)}</bdi> {t("wants", { day: dates(x) })}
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
  const dates = useDates();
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
        <p className="text-[16px] font-extrabold">{dates(x)}</p>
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
