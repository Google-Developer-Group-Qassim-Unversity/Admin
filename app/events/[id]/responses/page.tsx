"use client";

import * as React from "react";
import { Check, CheckCheck, ClipboardPaste, Copy, Ellipsis, Mail, MailCheck, RefreshCw, RotateCcw, Search, ShieldCheck, Star, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { ApplicantSheet } from "@/components/applicants/applicant-sheet";
import { RegistrationStrip } from "@/components/applicants/registration-strip";
import { EventRecommendationsSection } from "@/components/events/event-recommendations-section";
import { Faces, FloodCard } from "@/components/flood-card";
import { SectionHead } from "@/components/gdg";
import { ListCard } from "@/components/list-card";
import { memberInitials } from "@/components/member-details";
import { AcceptAllDialog, BulkAcceptDialog, RecommendMemberDialog, SendAcceptanceDialog } from "@/components/responses-tab-components";
import { AdminApplicantBadge, RecommendationBadge } from "@/components/responses-tab-components/applicant-badges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { useEventContext } from "@/contexts/event-context";
import { useSendAcceptance, useSendAcceptanceTest } from "@/hooks/use-acceptance";
import { useAccess } from "@/hooks/use-access";
import { useFormData, useFormSchema } from "@/hooks/use-form-data";
import { useRemoveRecommendation } from "@/hooks/use-recommendations";
import { useAcceptSubmissions, useResetEmailSent, useSubmissions } from "@/hooks/use-submissions";
import { isEventEnded } from "@/lib/event-lifecycle";
import { errorMessage } from "@/lib/api/errors";
import { useTimeAgo } from "@/lib/format";
import { mapSchemaToTitleAnswers, type FormResponse } from "@/lib/googl-parser";
import { isRecommendedByMember } from "@/lib/recommendations";
import {
  generateTSV,
  getAcceptAllPayload,
  getBulkAcceptPayload,
  getDuplicateQuestionKeys,
  getQuestionKeys,
  transformSubmissionsToRows,
  type TableRowData,
} from "@/lib/responses-utils";
import { normalizeArabic } from "@/lib/search-utils";
import { cn } from "@/lib/utils";

const SHOW = ["all", "waiting", "accepted"] as const;
type Show = (typeof SHOW)[number];
/** Rows shown at once; "show more" adds as many again. */
const PAGE = 40;

/**
 * Who wants to come, and the answer to each: registration at the top, one card
 * when accepted people haven't been told, then the people, each with their
 * answer on the row. A name opens what they wrote.
 */
export default function ApplicantsPage() {
  const t = useTranslations("applicants");
  const tt = useTranslations("responsesTable");
  const tr = useTranslations("recommendations");
  const ago = useTimeAgo();
  const { access, can } = useAccess();
  const { event, refetch } = useEventContext();
  const eventId = event?.id ?? 0;
  const canReview = can("submissions.review", event?.department_id);
  const canSend = can("emails.event", event?.department_id);

  const submissions = useSubmissions(canReview ? eventId : 0);
  const { data: formData = null, isLoading: formLoading, refetch: refetchForm } = useFormData(eventId);
  const { data: schema } = useFormSchema(canReview ? formData?.id : undefined);
  const accept = useAcceptSubmissions();
  const resend = useResetEmailSent(eventId);
  const removeRecommendation = useRemoveRecommendation(eventId);
  const send = useSendAcceptance();
  const sendTest = useSendAcceptanceTest();

  const [show, setShow] = React.useState<Show>("all");
  const [only, setOnly] = React.useState({ recommended: false, admin: false });
  const [query, setQuery] = React.useState("");
  const [limit, setLimit] = React.useState(PAGE);
  const [openId, setOpenId] = React.useState<number | null>(null);
  const [dialog, setDialog] = React.useState<"emails" | "all" | "send" | null>(null);
  const [recommending, setRecommending] = React.useState<{ id: number; name: string } | null>(null);

  const { rows, questions } = React.useMemo(() => {
    const complete = (submissions.data ?? []).filter((s) => s.submission_type !== "partial");
    const parsed = schema
      ? complete
          .filter((s) => s.submission_type === "google")
          .map((submission) => {
            try {
              const response = { answers: submission.google_submission_value as unknown as FormResponse };
              return { submission, parsedAnswers: mapSchemaToTitleAnswers(schema, [response as FormResponse])[0] ?? {} };
            } catch (error) {
              console.error("Error parsing submission:", error);
              return { submission, parsedAnswers: null };
            }
          })
      : [];
    const rows = transformSubmissionsToRows(complete, parsed).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
    const keys = getQuestionKeys(parsed);
    // A question that only asks again for the name or the university ID says nothing new.
    const repeated = new Set(getDuplicateQuestionKeys(rows, keys));
    return { rows, questions: keys.filter((key) => !repeated.has(key)) };
  }, [submissions.data, schema]);

  if (!event) return null;

  const accepted = rows.filter((row) => row.is_accepted);
  const unsent = accepted.filter((row) => !row.is_invited);
  const needle = normalizeArabic(query.trim());
  const shown = rows.filter(
    (row) =>
      (show === "all" || row.is_accepted === (show === "accepted")) &&
      (!only.recommended || row.recommendations.length > 0) &&
      (!only.admin || row.is_admin) &&
      (!needle || Object.values(row).some((value) => typeof value === "string" && normalizeArabic(value).includes(needle))),
  );
  const toAccept = shown.filter((row) => !row.is_accepted);
  const emailed = shown.filter((row) => row.is_accepted && row.is_invited);
  const openIndex = shown.findIndex((row) => row.submission_id === openId);
  // Accepting can move the open person out of the filter; their sheet stays.
  const open = rows.find((row) => row.submission_id === openId) ?? null;

  const refresh = () => {
    void refetchForm();
    refetch?.();
  };
  const answer = (row: TableRowData, value: boolean) =>
    accept.mutate([{ submission_id: row.submission_id, is_accepted: value }], {
      onError: (error) => toast.error(errorMessage(error, t("failed"))),
    });
  const acceptMany = async (payload: ReturnType<typeof getAcceptAllPayload>) => {
    try {
      await accept.mutateAsync(payload);
      toast.success(t("acceptedMany", { count: payload.length }));
      setDialog(null);
    } catch (error) {
      toast.error(errorMessage(error, t("failed")));
    }
  };
  const sendAgain = async (list: TableRowData[]) => {
    try {
      await resend.mutateAsync(list.map((row) => row.submission_id));
      toast.success(t("resendReady", { count: list.length }));
    } catch (error) {
      toast.error(errorMessage(error, t("failed")));
    }
  };
  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      toast.error(t("copyFailed"));
    }
  };
  const copySheet = () => {
    const columns = [
      ...(["name", "email", "phone_number", "uni_id", "gender", "uni_level", "uni_college", "submitted_at", "is_accepted", "is_invited"] as const).map((key, i) => ({
        key,
        label: tt((["name", "email", "phone", "uniId", "gender", "level", "college", "submittedAt", "accepted", "emailed"] as const)[i]),
      })),
      ...questions.map((key) => ({ key, label: key })),
    ];
    void copy(generateTSV(shown, columns), t("copiedRows", { count: shown.length }));
  };
  const recommendation = (row: TableRowData) => {
    if (!can("submissions.recommend")) return undefined;
    const member = { id: row.member_id, name: row.name };
    const mine = isRecommendedByMember(row.recommendations, access?.member_id ?? null);
    return {
      mine,
      pending: removeRecommendation.isPending,
      toggle: () =>
        mine
          ? removeRecommendation.mutate(member.id, {
              onSuccess: () => toast.success(tr("removedSuccess", { name: member.name })),
              onError: (error) => toast.error(errorMessage(error, tr("removeFailed"))),
            })
          : setRecommending(member),
    };
  };

  const filtered = only.recommended || only.admin;
  const loading = canReview && (submissions.isLoading || formLoading);
  const noForm = (formData?.formType ?? event.form_type) === "none";

  return (
    <>
      {unsent.length && canSend && !isEventEnded(event) ? (
        <FloodCard tone="yellow" aria-labelledby="unsent" className="flex flex-wrap items-center gap-x-5 gap-y-4 p-5 sm:px-6">
          <span aria-hidden="true" className="bg-primary text-primary-foreground grid size-12 shrink-0 place-items-center rounded-full">
            <Mail className="size-6" strokeWidth={2.2} />
          </span>
          <h2 id="unsent" className="min-w-0 flex-1 basis-56 text-[20px] leading-snug font-black text-balance">
            {t("unsent", { count: unsent.length })}
          </h2>
          <Button size="xl" className="max-sm:w-full" onClick={() => setDialog("send")}>
            {t("send")}
          </Button>
        </FloodCard>
      ) : null}

      {loading ? (
        <Skeleton className="h-24 w-full rounded-xl" />
      ) : (
        <RegistrationStrip
          event={event}
          formData={formData}
          canOpen={can("events.edit", event.department_id)}
          canManage={can("forms.manage", event.department_id) && !(event.status === "draft" && event.in_pipeline_request_id)}
          startOpen={canReview && rows.length === 0 && event.status !== "cancelled"}
          onChange={refresh}
        />
      )}

      {!canReview || (noForm && !rows.length) ? null : loading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : submissions.error ? (
        <Alert variant="destructive">
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription>{submissions.error.message}</AlertDescription>
        </Alert>
      ) : (
        <section aria-labelledby="applicants">
          <SectionHead
            id="applicants"
            title={t("title")}
            count={rows.length || undefined}
            action={
              rows.length ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" aria-label={t("menu.label")}>
                      <Ellipsis />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-60">
                    <DropdownMenuItem onClick={() => setDialog("all")} disabled={!toAccept.length}>
                      <CheckCheck />
                      {t("menu.acceptAll", { count: toAccept.length })}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setDialog("emails")}>
                      <ClipboardPaste />
                      {t("menu.acceptEmails")}
                    </DropdownMenuItem>
                    {emailed.length ? (
                      <DropdownMenuItem onClick={() => void sendAgain(emailed)}>
                        <RotateCcw />
                        {t("menu.resend", { count: emailed.length })}
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem checked={only.recommended} onCheckedChange={(on) => setOnly((was) => ({ ...was, recommended: !!on }))}>
                      <Star />
                      {t("menu.recommended")}
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuCheckboxItem checked={only.admin} onCheckedChange={(on) => setOnly((was) => ({ ...was, admin: !!on }))}>
                      <ShieldCheck />
                      {t("menu.admin")}
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={copySheet}>
                      <Copy />
                      {t("menu.copyRows")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!accepted.length}
                      onClick={() => void copy(accepted.map((row) => row.email).filter(Boolean).join(", "), t("copiedEmails", { count: accepted.length }))}
                    >
                      <Mail />
                      {t("menu.copyEmails")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => void submissions.refetch()}>
                      <RefreshCw />
                      {t("menu.refresh")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : undefined
            }
          />

          {rows.length === 0 ? (
            <ListCard className="flex flex-col items-center gap-4 px-6 py-12 text-center">
              <Faces mood="sleep" className="w-44" />
              <p className="text-[18px] font-extrabold">{t("empty.title")}</p>
              <p className="text-ink-2 max-w-[42ch] text-[15px] text-pretty">{t("empty.body")}</p>
            </ListCard>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2.5 pb-3">
                <SegmentedControl
                  label={t("show.label")}
                  value={show}
                  onValueChange={(value) => {
                    setShow(value as Show);
                    setLimit(PAGE);
                  }}
                  options={SHOW.map((value) => ({
                    value,
                    label: (
                      <>
                        {t(`show.${value}`)}
                        <span className="tabular text-ink-2 text-[13px] font-medium">{{ all: rows.length, waiting: rows.length - accepted.length, accepted: accepted.length }[value]}</span>
                      </>
                    ),
                  }))}
                  className="sm:w-[380px]"
                />
                <div className="relative min-w-0 flex-1 basis-52 sm:ms-auto sm:max-w-72">
                  <Search className="text-ink-3 pointer-events-none absolute start-3.5 top-1/2 size-[18px] -translate-y-1/2" aria-hidden="true" />
                  <Input
                    type="search"
                    enterKeyHint="search"
                    autoComplete="off"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label={t("search")}
                    placeholder={t("search")}
                    className="bg-card ps-10"
                  />
                </div>
                {filtered ? (
                  <Button variant="secondary" size="sm" onClick={() => setOnly({ recommended: false, admin: false })}>
                    {t(only.recommended && only.admin ? "menu.both" : only.recommended ? "menu.recommended" : "menu.admin")}
                    <X />
                    <span className="sr-only">{t("menu.clear")}</span>
                  </Button>
                ) : null}
              </div>
              <ListCard>
                {shown.length === 0 ? (
                  <p className="text-ink-2 px-4 py-8 text-center text-[15px]">{t(show === "waiting" && !needle && !filtered ? "allAnswered" : "noneFound")}</p>
                ) : (
                  <ul>
                    {shown.slice(0, limit).map((row) => (
                      <li key={row.submission_id} className="border-line hover:bg-surface-2/60 relative flex min-h-[72px] items-center gap-3 border-b px-4 py-2.5 transition-colors last:border-b-0">
                        <span
                          aria-hidden="true"
                          className={cn("grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-bold", row.is_accepted ? "bg-green-soft text-green-ink" : "bg-blue-soft text-blue-ink")}
                        >
                          {memberInitials(row.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex min-w-0 items-center gap-1.5">
                            <button
                              type="button"
                              aria-haspopup="dialog"
                              onClick={() => setOpenId(row.submission_id)}
                              className="focus-visible:after:outline-ring min-w-0 truncate text-start text-[16px] font-bold outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2"
                            >
                              <bdi>{row.name}</bdi>
                            </button>
                            <span className="relative z-1 flex shrink-0 items-center gap-1">
                              <RecommendationBadge recommendations={row.recommendations} />
                              {row.is_admin ? <AdminApplicantBadge departments={row.admin_departments} /> : null}
                            </span>
                          </p>
                          <p className="text-ink-2 flex gap-2.5 text-[14px]">
                            {row.uni_college ? <bdi className="truncate">{row.uni_college}</bdi> : null}
                            <span className="shrink-0">{ago(row.submitted_at)}</span>
                          </p>
                        </div>
                        {row.is_accepted ? (
                          row.is_invited ? (
                            <span className="text-green-ink flex shrink-0 items-center gap-1.5 px-2 text-[14px] font-bold">
                              <MailCheck className="size-[18px]" aria-hidden="true" />
                              <span className="@max-[440px]:sr-only">{t("row.emailed")}</span>
                            </span>
                          ) : (
                            <Button variant="ghost" size="sm" className="text-green-ink relative z-1 shrink-0" aria-label={t("row.undo", { name: row.name })} onClick={() => answer(row, false)}>
                              <Check />
                              {t("row.accepted")}
                            </Button>
                          )
                        ) : (
                          <Button variant="outline" size="sm" className="relative z-1 shrink-0" aria-label={t("row.acceptName", { name: row.name })} onClick={() => answer(row, true)}>
                            {t("row.accept")}
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </ListCard>
              {shown.length > limit ? (
                <Button variant="outline" className="mx-auto mt-4 flex" onClick={() => setLimit((was) => was + PAGE)}>
                  {t("more", { count: shown.length - limit })}
                </Button>
              ) : null}
            </>
          )}
        </section>
      )}

      {canReview && loading ? null : <EventRecommendationsSection event={event} applied={new Set(rows.map((row) => row.member_id))} />}

      <ApplicantSheet
        row={open}
        questions={questions}
        position={{ index: openIndex, total: shown.length }}
        onMove={(by) => setOpenId(shown[openIndex + by]?.submission_id ?? openId)}
        onClose={() => setOpenId(null)}
        onAccept={answer}
        onResend={(row) => void sendAgain([row])}
        recommend={open ? recommendation(open) : undefined}
      />
      <BulkAcceptDialog
        open={dialog === "emails"}
        onOpenChange={(on) => setDialog(on ? "emails" : null)}
        onSubmit={async (emails) => {
          const { payload, acceptedCount } = getBulkAcceptPayload(rows, emails);
          if (acceptedCount) await acceptMany(payload);
          else toast.warning(t("noMatch"));
        }}
        isLoading={accept.isPending}
      />
      <AcceptAllDialog
        open={dialog === "all"}
        onOpenChange={(on) => setDialog(on ? "all" : null)}
        onSubmit={() => void acceptMany(getAcceptAllPayload(toAccept))}
        submissionCount={toAccept.length}
        isLoading={accept.isPending}
      />
      <SendAcceptanceDialog
        open={dialog === "send"}
        onOpenChange={(on) => setDialog(on ? "send" : null)}
        recipients={unsent.map((row) => ({ name: row.name, email: row.email }))}
        onSubmit={async (subject, htmlContent) => {
          try {
            // The count is what the server queued: somebody may have accepted a person meanwhile.
            const queued = await send.mutateAsync({ eventId: event.id, subject, htmlContent });
            toast.success(t("queued", { count: queued.recipient_count }));
            setDialog(null);
          } catch (error) {
            toast.error(errorMessage(error, t("sendFailed")));
          }
        }}
        onTestSubmit={async (subject, htmlContent, emails) => {
          try {
            await sendTest.mutateAsync({ subject, htmlContent, emails });
            toast.success(t("testSent", { count: emails.length }));
          } catch (error) {
            toast.error(errorMessage(error, t("sendFailed")));
          }
        }}
        isLoading={send.isPending}
        isTestLoading={sendTest.isPending}
        event={event}
      />
      <RecommendMemberDialog open={recommending !== null} onOpenChange={(on) => !on && setRecommending(null)} eventId={event.id} fixedMember={recommending} />
    </>
  );
}
