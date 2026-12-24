"use client";

import * as React from "react";
import { Check, ChevronLeft, ChevronRight, MailCheck, RotateCcw, Star, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { memberInitials } from "@/components/member-details";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { TableRowData } from "@/lib/responses-utils";
import { useTimeAgo } from "@/lib/format";

/**
 * One applicant, opened from their row: what they answered, who recommended
 * them, how to reach them, and the answer to them. The arrows go to the next
 * one, so a leader can read everybody without closing it.
 */
export function ApplicantSheet({
  row,
  questions,
  position,
  onMove,
  onClose,
  onAccept,
  onResend,
  recommend,
}: {
  row: TableRowData | null;
  questions: string[];
  position: { index: number; total: number };
  onMove: (by: 1 | -1) => void;
  onClose: () => void;
  onAccept: (row: TableRowData, accepted: boolean) => void;
  onResend: (row: TableRowData) => void;
  recommend?: { mine: boolean; toggle: () => void; pending: boolean };
}) {
  const t = useTranslations("applicants.sheet");
  const tf = useTranslations("responsesTable");
  const tc = useTranslations("common.actions");
  const ago = useTimeAgo();
  const locale = useLocale();

  if (!row) return null;
  const answers = questions.map((q) => [q, row[q]] as const).filter(([, a]) => a != null && a !== "");
  const facts = [
    [tf("college"), row.uni_college, "auto"],
    [tf("level"), row.uni_level, "auto"],
    [tf("uniId"), row.uni_id, "ltr"],
    [tf("phone"), row.phone_number, "ltr"],
    [tf("email"), row.email, "ltr"],
  ] as const;

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side={locale === "ar" ? "left" : "right"} closeLabel={tc("close")} className="w-full! gap-0 sm:max-w-md!">
        <header className="flex items-center gap-3 px-5 pt-5 pb-4 pe-14">
          <span aria-hidden="true" className="bg-blue-soft text-blue-ink grid size-12 shrink-0 place-items-center rounded-full text-[15px] font-bold">
            {memberInitials(String(row.name))}
          </span>
          <div className="min-w-0">
            <SheetTitle className="text-[20px] wrap-anywhere">
              <bdi>{row.name}</bdi>
            </SheetTitle>
            <SheetDescription>{t("applied", { when: ago(row.submitted_at) })}</SheetDescription>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-5 pb-6">
          {row.recommendations.length ? (
            <ul className="bg-yellow-soft flex flex-col gap-3 rounded-2xl p-4">
              {row.recommendations.map((rec) => (
                <li key={rec.id} className="flex gap-2.5">
                  <Star className="text-yellow-ink mt-0.5 size-[18px] shrink-0 fill-current" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold">{t("recommendedBy", { name: rec.recommended_by_name })}</p>
                    {rec.note ? (
                      <p className="text-[15px] break-words">
                        <bdi>{rec.note}</bdi>
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          {answers.length ? (
            <dl className="flex flex-col gap-4">
              {answers.map(([question, answer]) => (
                <div key={question}>
                  <dt dir="auto" className="text-ink-2 text-[14px]">
                    {question}
                  </dt>
                  <dd dir="auto" className="text-[16px] leading-relaxed font-medium break-words whitespace-pre-wrap">
                    {String(answer)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-ink-2 text-[15px]">{t("noAnswers")}</p>
          )}

          <dl className="border-line flex flex-col border-t">
            {facts.map(([label, value, dir]) =>
              value ? (
                <div key={label} className="border-line flex min-h-11 items-center gap-4 border-b py-2">
                  <dt className="text-ink-2 w-28 shrink-0 text-[14px]">{label}</dt>
                  <dd className="min-w-0 text-[15px] font-medium wrap-anywhere">
                    <span dir={dir}>{value}</span>
                  </dd>
                </div>
              ) : null,
            )}
          </dl>

          <div className="flex flex-wrap gap-2">
            {recommend ? (
              <Button variant="outline" size="sm" onClick={recommend.toggle} disabled={recommend.pending} aria-pressed={recommend.mine}>
                <Star className={recommend.mine ? "fill-current" : undefined} />
                {t(recommend.mine ? "unrecommend" : "recommend")}
              </Button>
            ) : null}
            {row.is_accepted && row.is_invited ? (
              <Button variant="outline" size="sm" onClick={() => onResend(row)}>
                <RotateCcw />
                {t("resend")}
              </Button>
            ) : null}
          </div>
        </div>

        <footer className="border-line flex items-center gap-2 max-sm:flex-wrap max-sm:justify-end border-t px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {row.is_accepted ? (
            <>
              <p className="text-green-ink flex min-w-0 flex-1 items-center max-sm:basis-full gap-2 text-[15px] font-bold">
                {row.is_invited ? <MailCheck className="size-5 shrink-0" aria-hidden="true" /> : <Check className="size-5 shrink-0" aria-hidden="true" />}
                {t(row.is_invited ? "acceptedEmailed" : "accepted")}
              </p>
              <Button variant="ghost" className="max-sm:me-auto max-sm:-ms-3" onClick={() => onAccept(row, false)}>
                <Undo2 />
                {t("undo")}
              </Button>
            </>
          ) : (
            <Button size="xl" className="flex-1" onClick={() => onAccept(row, true)}>
              <Check />
              {t("accept")}
            </Button>
          )}
          <Button variant="outline" size="icon" onClick={() => onMove(-1)} disabled={position.index <= 0} aria-label={t("previous")}>
            <ChevronLeft className="rtl:-scale-x-100" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => onMove(1)} disabled={position.index >= position.total - 1} aria-label={t("next")}>
            <ChevronRight className="rtl:-scale-x-100" />
          </Button>
        </footer>
      </SheetContent>
    </Sheet>
  );
}
