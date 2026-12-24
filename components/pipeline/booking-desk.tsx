"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, Ban, CalendarCheck, CalendarX2, Hand, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { FloodCard, type FloodTone } from "@/components/flood-card";
import { useJourneyWords } from "@/components/journey";
import { BookingCalendar } from "@/components/pipeline/booking-calendar";
import { useBookOver } from "@/components/pipeline/override-dialog";
import { isBookable, useDepartmentName } from "@/components/pipeline/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/hooks/use-access";
import { useAskException, useBookingExceptions } from "@/hooks/use-booking-exceptions";
import { useNow } from "@/hooks/use-now";
import { useBanDays, useBlockMutation, useBookRequest } from "@/hooks/use-pipeline";
import { useRangePicker } from "@/hooks/use-range-picker";
import { isolate, useFormatters } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CalendarDay, PipelineMe } from "@/lib/pipeline-types";

/** The calendar and, beside it (under it on a phone), the one panel that answers whatever was tapped. */
function Desk({ calendar, panel, answered }: { calendar: React.ReactNode; panel: React.ReactNode; answered: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (answered) ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [answered]);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="panel p-3! sm:p-5!">{calendar}</section>
      <div ref={ref} aria-live="polite" className="scroll-mb-28 lg:sticky lg:top-24">
        {panel}
      </div>
    </div>
  );
}

function Panel({ tone, title, children }: { tone?: FloodTone; title: React.ReactNode; children: React.ReactNode }) {
  const body = (
    <div className="flex flex-col gap-4 p-5 sm:p-6">
      <h2 className="text-[25px] leading-tight font-black text-balance">{title}</h2>
      {children}
    </div>
  );
  return tone ? <FloodCard tone={tone}>{body}</FloodCard> : <section className="bg-card border-line rounded-4xl border shadow-[var(--e1)] [background-image:var(--card-light)]">{body}</section>;
}

/** The picked days as they'd be torn off a wall calendar. */
function DayTiles({ days }: { days: string[] }) {
  const fmt = useFormatters();
  const part = (date: string, options: Intl.DateTimeFormatOptions) => fmt.custom(new Date(`${date}T12:00:00`), options);
  return (
    <ul className="flex flex-wrap gap-2">
      {days.map((date) => (
        <li key={date} className="bg-primary text-primary-foreground tabular flex min-w-[68px] flex-col items-center rounded-[18px] px-3 py-2 leading-tight">
          <span className="text-[13px] font-bold">{part(date, { weekday: "long" })}</span>
          <b className="text-[27px] leading-none">{part(date, { day: "numeric" })}</b>
          <span className="text-[13px] font-bold">{part(date, { month: "long" })}</span>
        </li>
      ))}
    </ul>
  );
}

const message = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/**
 * A department books days for an event. Every tap gets an answer: the days it
 * picked and what holding them means, or why that day can't be booked and what
 * to do about it.
 */
export function BookDays({ me, ownIds, canBook }: { me: PipelineMe; ownIds: ReadonlySet<number>; canBook: boolean }) {
  const t = useTranslations("booking");
  const now = useNow();
  const words = useJourneyWords();
  const router = useRouter();
  const departmentName = useDepartmentName();
  const { can } = useAccess();
  const { max_booking_days: max, hold_hours: hours, lockout_days: lockout } = me.rules;
  const options = { overrideLockout: can("pipeline.override_lockout"), overrideBookings: can("pipeline.override_bookings") };
  const bookable = (day: CalendarDay) => canBook && isBookable(day, me, options);
  const range = useRangePicker(max, bookable);
  const [refused, setRefused] = React.useState<CalendarDay | null>(null);
  const [asking, setAsking] = React.useState(false);
  const book = useBookRequest();
  const over = useBookOver(me);

  // Someone else's department is always a deliberate pick, only for whoever may book for the whole club.
  const own = me.departments.filter((d) => ownIds.has(d.id));
  const others = me.is_super_admin ? me.departments.filter((d) => !ownIds.has(d.id)) : [];
  const [departmentId, setDepartmentId] = React.useState(() => (own[0] ? String(own[0].id) : ""));
  const days = [...range.selected].sort();

  const onDayClick = (day: CalendarDay, all: ReadonlyMap<string, CalendarDay>) => {
    setAsking(false);
    if (bookable(day)) {
      setRefused(null);
      range.onDayClick(day, all);
    } else {
      range.reset();
      setRefused(day);
    }
  };

  const onBook = async () => {
    if (!range.start || !range.end || !departmentId) return;
    const [start, end] = [range.start, range.end];
    try {
      await over.guard(start, end, undefined, async (bumps) => {
        try {
          const request = await book.mutateAsync({ departmentId: Number(departmentId), start, end, bumps });
          toast.success(t("book.done"));
          router.push(`/pipeline/requests/${request.id}`);
        } catch (error) {
          toast.error(message(error, t("failed")));
        }
      });
    } catch (error) {
      toast.error(message(error, t("failed")));
    }
  };

  const pickDepartment =
    own.length + others.length > 1 ? (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="book-department">{t("department")}</Label>
        <Select value={departmentId} onValueChange={setDepartmentId}>
          <SelectTrigger id="book-department" className="bg-surface w-full">
            <SelectValue placeholder={t("departmentPick")} />
          </SelectTrigger>
          <SelectContent>
            {[["yours", own] as const, ["others", others] as const].map(([key, list]) =>
              list.length ? (
                <SelectGroup key={key}>
                  {others.length ? <SelectLabel>{t(`departments.${key}`)}</SelectLabel> : null}
                  {list.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      <bdi>{departmentName(d)}</bdi>
                    </SelectItem>
                  ))}
                </SelectGroup>
              ) : null,
            )}
          </SelectContent>
        </Select>
      </div>
    ) : null;

  const until = words.when(new Date(now + hours * 3_600_000).toISOString());
  const panel = refused ? (
    asking && departmentId ? (
      <AskPanel day={refused} departmentId={Number(departmentId)} department={pickDepartment} onDone={() => { setAsking(false); setRefused(null); }} />
    ) : (
      <Refused day={refused} lockout={lockout} canAsk={canBook} onAsk={() => setAsking(true)} />
    )
  ) : days.length ? (
    <Panel tone="yellow" title={t("days", { count: days.length })}>
      <DayTiles days={days} />
      {pickDepartment}
      <p className="text-[16px] leading-relaxed font-medium text-pretty">{t.rich("book.means", { when: until, b: (c) => <b>{c}</b> })}</p>
      <Button size="xl" onClick={onBook} disabled={!departmentId || book.isPending}>
        {book.isPending ? <Loader2 className="animate-spin" /> : <CalendarCheck />}
        {t("book.button")}
      </Button>
    </Panel>
  ) : (
    <Panel title={t(canBook ? "book.start" : "look.start")}>
      <p className="text-ink-2 text-[16px] leading-relaxed text-pretty">{t(canBook ? "book.hint" : "look.hint", { max, lockout })}</p>
    </Panel>
  );

  return (
    <>
      {over.dialog}
      <Desk
        answered={refused ? `no-${refused.date}-${asking}` : days.join()}
        calendar={
          <BookingCalendar
            selected={refused ? new Set([refused.date]) : range.selected}
            range={{ start: range.start, end: range.end }}
            flash={range.flash}
            onDayClick={onDayClick}
            showNotes={false}
            ownIds={ownIds}
          />
        }
        panel={panel}
      />
    </>
  );
}

/** Why this day can't be booked, whose it is, and the way around it when there is one. */
function Refused({ day, lockout, canAsk, onAsk }: { day: CalendarDay; lockout: number; canAsk: boolean; onAsk: () => void }) {
  const t = useTranslations("booking.no");
  const words = useJourneyWords();
  const departmentName = useDepartmentName();
  const { can } = useAccess();
  const today = new Date().toLocaleDateString("en-CA");
  const event = day.requests?.[0];
  const past = day.date < today;

  if (event) {
    const department = isolate(departmentName(event.department));
    return (
      <Panel tone="blue" title={event.title ? <bdi>{event.title}</bdi> : t("untitled")}>
        <p className="text-[16px] leading-relaxed font-medium">{t(day.status === "held" ? "held" : "taken", { department, day: words.day(day.date) })}</p>
        {can("pipeline.view_all") || can("pipeline.request", event.department.id) ? (
          <Button asChild size="xl">
            <Link href={`/pipeline/requests/${event.id}`}>
              {t("open")}
              <ArrowLeft className="ltr:-scale-x-100" />
            </Link>
          </Button>
        ) : null}
      </Panel>
    );
  }
  const closed = day.status === "banned";
  return (
    <Panel tone={past ? undefined : "blue"} title={t(past ? "past" : closed ? "closed" : "soon", { day: words.day(day.date) })}>
      {past ? null : (
        <p className="text-[16px] leading-relaxed font-medium text-pretty">
          {closed
            ? day.blocked_by
              ? t("closedWhy", { name: isolate(day.blocked_by.name), reason: isolate(day.reason ?? "") })
              : (day.reason ?? "")
            : t("soonWhy", { lockout })}
        </p>
      )}
      {!past && canAsk ? (
        <>
          <p className="text-[15px]">{t("askHint")}</p>
          <Button size="xl" onClick={onAsk}>
            <Hand />
            {t("ask")}
          </Button>
        </>
      ) : null}
    </Panel>
  );
}

/** Asking Logistics for a day that is too soon or closed. */
function AskPanel({ day, departmentId, department, onDone }: { day: CalendarDay; departmentId: number; department: React.ReactNode; onDone: () => void }) {
  const t = useTranslations("booking.ask");
  const words = useJourneyWords();
  const ask = useAskException();
  const waiting = useBookingExceptions({ pending: true }).data?.find((x) => x.department.id === departmentId);
  const [reason, setReason] = React.useState("");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await ask.mutateAsync({ department_id: departmentId, start_date: day.date, end_date: day.date, reason: reason.trim() });
      toast.success(t("sent"));
      onDone();
    } catch (error) {
      toast.error(message(error, t("failed")));
    }
  };
  return (
    <Panel tone="blue" title={t("title", { day: words.day(day.date) })}>
      <form onSubmit={send} className="flex flex-col gap-4">
        {department}
        {waiting ? (
          <p className="text-[16px] font-medium">{t("already")}</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ask-reason">{t("why")}</Label>
            <Textarea id="ask-reason" rows={3} maxLength={500} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("placeholder")} className="bg-surface" />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="xl" disabled={!reason.trim() || !!waiting || ask.isPending} className="flex-1">
            {ask.isPending ? <Loader2 className="animate-spin" /> : <Send className="rtl:-scale-x-100" />}
            {t("send")}
          </Button>
          <Button type="button" size="xl" variant="ghost" onClick={onDone}>
            {t("back")}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/** An event the teams don't work on: any days at all, past, closed or taken, next to each other or not. */
export function DirectDays({ ownIds }: { ownIds: ReadonlySet<number> }) {
  const t = useTranslations("booking");
  const [picked, setPicked] = React.useState<ReadonlySet<string>>(new Set());
  const days = [...picked].sort();
  const toggle = (day: CalendarDay) =>
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(day.date)) next.add(day.date);
      return next;
    });
  return (
    <Desk
      answered={days.join()}
      calendar={<BookingCalendar selected={new Set(picked)} onDayClick={toggle} showNotes={false} ownIds={ownIds} />}
      panel={
        days.length ? (
          <Panel tone="yellow" title={t("days", { count: days.length })}>
            <DayTiles days={days} />
            <p className="text-[16px] leading-relaxed font-medium text-pretty">{t("direct.means")}</p>
            <Button asChild size="xl">
              <Link href={`/events/create?days=${days.join(",")}`}>
                {t("direct.button")}
                <ArrowLeft className="ltr:-scale-x-100" />
              </Link>
            </Button>
          </Panel>
        ) : (
          <Panel title={t("direct.start")}>
            <p className="text-ink-2 text-[16px] leading-relaxed text-pretty">{t("direct.hint")}</p>
          </Panel>
        )
      }
    />
  );
}

/** Logistics closes a run of days with one reason, or taps a closed one to open it or fix the reason. */
export function CloseDays({ ownIds }: { ownIds: ReadonlySet<number> }) {
  const t = useTranslations("booking");
  const today = new Date().toLocaleDateString("en-CA");
  const closable = (day: CalendarDay) => day.date >= today && day.status !== "banned";
  const range = useRangePicker(null, closable);
  const [closed, setClosed] = React.useState<CalendarDay | null>(null);
  const [taken, setTaken] = React.useState<ReadonlySet<string>>(new Set());
  const [reason, setReason] = React.useState("");
  const ban = useBanDays();
  const days = [...range.selected].sort();
  const hit = days.filter((d) => taken.has(d)).length;

  const onDayClick = (day: CalendarDay, all: ReadonlyMap<string, CalendarDay>) => {
    setTaken((current) => new Set([...current, ...[...all.values()].filter((d) => d.requests?.length).map((d) => d.date)]));
    if (day.status === "banned") {
      range.reset();
      setClosed(day);
    } else {
      setClosed(null);
      range.onDayClick(day, all);
    }
  };
  const close = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await ban.mutateAsync({ dates: days, reason: reason.trim() });
      toast.success(t("close.done", { count: result.count }));
      range.reset();
      setReason("");
    } catch (error) {
      toast.error(message(error, t("failed")));
    }
  };

  return (
    <Desk
      answered={closed ? `closed-${closed.date}` : days.join()}
      calendar={
        <BookingCalendar
          selected={closed ? new Set([closed.date]) : range.selected}
          range={{ start: range.start, end: range.end }}
          onDayClick={onDayClick}
          isSelectable={(day) => day.date >= today}
          ownIds={ownIds}
        />
      }
      panel={
        closed ? (
          <ClosedDay key={closed.date} day={closed} onDone={() => setClosed(null)} />
        ) : days.length ? (
          <Panel tone="red" title={t("days", { count: days.length })}>
            <form onSubmit={close} className="flex flex-col gap-4">
              {days.length <= 6 ? <DayTiles days={days} /> : <DayTiles days={[days[0], days[days.length - 1]]} />}
              {hit ? (
                <p className="bg-surface flex items-start gap-2.5 rounded-2xl px-3.5 py-3 text-[15px] font-bold">
                  <CalendarX2 className="mt-1 size-4 shrink-0" aria-hidden="true" />
                  {t("close.hits", { count: hit })}
                </p>
              ) : null}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="close-reason">{t("close.why")}</Label>
                <Input id="close-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder={t("close.placeholder")} className="bg-surface" />
              </div>
              <Button type="submit" size="xl" disabled={!reason.trim() || ban.isPending}>
                {ban.isPending ? <Loader2 className="animate-spin" /> : <Ban />}
                {t("close.button")}
              </Button>
            </form>
          </Panel>
        ) : (
          <Panel title={t("close.start")}>
            <p className="text-ink-2 text-[16px] leading-relaxed text-pretty">{t("close.hint")}</p>
          </Panel>
        )
      }
    />
  );
}

function ClosedDay({ day, onDone }: { day: CalendarDay; onDone: () => void }) {
  const t = useTranslations("booking.open");
  const words = useJourneyWords();
  const block = useBlockMutation();
  const ban = useBanDays();
  const [reason, setReason] = React.useState(day.reason ?? "");
  const busy = block.isPending || ban.isPending;
  const run = async (work: () => Promise<unknown>, said: string) => {
    try {
      await work();
      toast.success(said);
      onDone();
    } catch (error) {
      toast.error(message(error, t("failed")));
    }
  };
  return (
    <Panel tone="red" title={t("title", { day: words.day(day.date) })}>
      {day.blocked_by ? <p className="text-[15px] font-medium">{t("by", { name: isolate(day.blocked_by.name) })}</p> : null}
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => block.mutateAsync({ blockId: day.block_id!, reason: reason.trim() }), t("reasonSaved"));
        }}
      >
        <Label htmlFor="closed-reason">{t("reason")}</Label>
        <div className="flex gap-2">
          <Input id="closed-reason" value={reason} maxLength={200} disabled={!day.block_id} onChange={(e) => setReason(e.target.value)} className="bg-surface" />
          <Button type="submit" variant="outline" className={cn(reason.trim() === (day.reason ?? "") && "invisible")} disabled={busy || !reason.trim()}>
            {t("save")}
          </Button>
        </div>
      </form>
      <div className="flex flex-col gap-2">
        <Button size="xl" disabled={busy} onClick={() => run(() => ban.mutateAsync({ dates: [day.date], unban: true }), t("opened"))}>
          <CalendarCheck />
          {t("day")}
        </Button>
        {day.block_id ? (
          <Button size="xl" variant="ghost" disabled={busy} onClick={() => run(() => block.mutateAsync({ blockId: day.block_id! }), t("openedAll"))}>
            {t("all")}
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}
