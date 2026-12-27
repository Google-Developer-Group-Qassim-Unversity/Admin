"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { addDays, format, parseISO } from "date-fns";
import { CalendarPlus, CalendarX2, FilePlus, Hand, Lock, LockOpen, Pencil, Send, X } from "lucide-react";
import { toast } from "sonner";

import { useJourneyWords } from "@/components/journey";
import { BookingCalendar } from "@/components/pipeline/booking-calendar";
import { useBookOver } from "@/components/pipeline/override-dialog";
import { useDepartmentName } from "@/components/pipeline/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateField } from "@/components/ui/date-field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/hooks/use-access";
import { useAskException, useBookingExceptions } from "@/hooks/use-booking-exceptions";
import { useDayPicker } from "@/hooks/use-day-picker";
import { useNow } from "@/hooks/use-now";
import { useBanDays, useBlockMutation, useBookRequest, usePipelineCalendar } from "@/hooks/use-pipeline";
import { daysBetween, isApart } from "@/lib/days";
import { isolate, useFormatters } from "@/lib/format";
import type { CalendarDay, PipelineMe } from "@/lib/pipeline-types";
import { cn } from "@/lib/utils";

const DAY = 86_400_000;
const message = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);
const isFree = (day: CalendarDay) => day.status === "open";
const GROUND = { yellow: "bg-yellow-soft", blue: "bg-blue-soft", red: "bg-red-soft" } as const;

/** What the panel is asking for, over the days it is about. */
type Act = "close" | "ask" | "reason" | null;

/**
 * Booking days for an event, and everything else a day can need, on one page. A
 * tap on a free day picks it (again drops it); a tap on any other day tells about
 * it and leaves the pick alone. The panel says what can be done, so a tap never
 * means one thing here and another there.
 */
export function BookingDesk({ me, ownIds }: { me: PipelineMe; ownIds: ReadonlySet<number> }) {
  const t = useTranslations("booking");
  const words = useJourneyWords();
  const { can } = useAccess();
  const canBook = can("pipeline.request");
  const canClose = can("pipeline.bans");
  const canMake = can("events.create_direct");
  const { max_booking_days: max, lockout_days: lockout } = me.rules;

  // Closing takes as many days as it needs; only booking has a limit.
  const cap = canClose ? null : max;
  const picker = useDayPicker(cap);
  const [looked, setLook] = React.useState<CalendarDay | null>(null);
  const [act, setAct] = React.useState<Act>(null);
  const [show, setShow] = React.useState<string>();
  const days = picker.days;

  const now = useNow();
  const [start, until] = [format(now, "yyyy-MM-dd"), format(now + 100 * DAY, "yyyy-MM-dd")];
  const calendar = usePipelineCalendar(start, until).data;
  const from = calendar?.today ?? start;
  const ahead = calendar?.days ?? [];
  // The day as it is now: an answer or a booking can change it while it is open.
  const look = looked && (ahead.find((d) => d.date === looked.date) ?? looked);
  /** The first free day from the one being looked at. */
  const near = ahead.find((d) => isFree(d) && !picker.selected.has(d.date) && (!look || d.date > look.date))?.date;

  const pending = useBookingExceptions({ pending: true }).data ?? [];
  const asked = new Set(pending.filter((x) => x.can_answer).flatMap((x) => x.dates));
  const waiting = new Map(pending.filter((x) => !x.can_answer).flatMap((x) => x.dates.map((date) => [date, t("ask.waiting")] as const)));
  // A department asks for one thing at a time. With several to pick from, the form says it.
  const askedAlready = ownIds.size === 1 && me.departments.length === 1 && pending.some((x) => ownIds.has(x.department.id));

  const onDayClick = (day: CalendarDay) => {
    setAct(null);
    if (picker.selected.has(day.date) || (isFree(day) && (canBook || canClose))) {
      setLook(null);
      picker.onDayClick(day);
    } else setLook(look?.date === day.date ? null : day);
  };
  const add = (date: string) => {
    if (cap !== null && days.length >= cap) return void toast.error(t("limit", { max }), { id: "booking-limit" });
    picker.pick([...days, date].sort());
    setLook(null);
    setAct(null);
    setShow(date);
  };
  const close = () => {
    if (act && (look || canBook)) return setAct(null);
    if (!look) picker.reset();
    setLook(null);
    setAct(null);
  };
  const done = () => {
    if (!look) picker.reset();
    setLook(null);
    setAct(null);
  };

  const make = (main = false) =>
    canMake ? (
      <Button asChild size={main ? "xl" : "lg"} variant={main ? "default" : "outline"} className="w-full">
        <Link href={look ? `/events/create?days=${look.date}` : days.length ? `/events/create?days=${days.join(",")}` : "/events/create"}>
          <FilePlus />
          {t("make")}
        </Link>
      </Button>
    ) : null;
  const lock = canClose ? (
    <Button size="lg" variant="outline" className="w-full" onClick={() => setAct("close")}>
      <Lock />
      {t(!look && days.length > 1 ? "close.days" : "close.day")}
    </Button>
  ) : null;
  const nearest =
    near && canBook && days.length < max ? (
      <Button size="lg" variant="outline" className="w-full" onClick={() => add(near)}>
        {t("near", { day: words.day(near) })}
      </Button>
    ) : null;
  const open = <OpenDay key="open" date={look?.date ?? ""} onDone={done} />;
  const askFor = (day: CalendarDay) =>
    waiting.has(day.date) ? (
      <p className="font-bold">{t("ask.arrived")}</p>
    ) : askedAlready ? (
      <p>{t("ask.already")}</p>
    ) : (
      <Button size="lg" variant="outline" className="w-full" onClick={() => setAct("ask")}>
        <Hand />
        {t("ask.button")}
      </Button>
    );
  // Looking at another day never costs the ones already picked.
  const kept =
    look && days.length ? (
      <p className="text-[15px]">
        {t.rich("kept", {
          count: days.length,
          days: days.length === 1 ? words.day(days[0]) : t("days", { count: days.length }),
          back: (c) => (
            <button type="button" onClick={() => setLook(null)} className="focus-visible:outline-ring cursor-pointer font-bold underline underline-offset-4 focus-visible:outline-2">
              {c}
            </button>
          ),
        })}
      </p>
    ) : null;

  const panel = (() => {
    const target = look ? [look.date] : days;
    if (canClose && (act === "close" || (!look && days.length && !canBook))) return <CloseForm key={target.join()} days={target} onClose={close} onDone={done} />;
    if (look && act === "ask") return <AskForm me={me} ownIds={ownIds} dates={days.length < max ? [...days, look.date].sort() : [look.date]} onClose={close} onDone={() => {
      picker.reset();
      done();
    }} />;
    if (look) {
      const past = look.date < from;
      const event = look.requests?.[0];
      const day = words.day(look.date);
      if (event) {
        const closed = look.status === "banned";
        const over = can("pipeline.override_bookings") && canBook && !past && !closed;
        return <Taken day={look} onClose={close} actions={nearest} others={[over ? <Anyway key="anyway" onClick={() => add(look.date)} /> : null, past || !canClose ? null : closed ? open : lock, make()]} footer={kept} />;
      }
      if (past)
        return (
          <Panel tone="blue" title={t("no.past", { day })} onClose={close}>
            <p>{t("no.pastWhy")}</p>
            {make(true)}
            {kept}
          </Panel>
        );
      if (look.status === "banned") return <Closed day={look} editing={act === "reason"} onEdit={() => setAct("reason")} onClose={close} onDone={done} others={[make()]} footer={kept}>{nearest}{canBook ? askFor(look) : null}</Closed>;
      if (isFree(look))
        return (
          <Panel title={day} onClose={close}>
            <p>{t("no.free")}</p>
            {make()}
          </Panel>
        );
      const anyway = can("pipeline.override_lockout") && canBook;
      return (
        <Panel tone="blue" title={look.date === from ? t("no.today") : t("no.soon", { day })} onClose={close}>
          <p>{t("no.soonWhy", { lockout })}</p>
          {anyway ? <Anyway main onClick={() => add(look.date)} /> : nearest}
          {canBook && !anyway ? askFor(look) : null}
          <Others>{[lock, make()]}</Others>
          {kept}
        </Panel>
      );
    }
    if (days.length) return <BookForm me={me} ownIds={ownIds} days={days} onClose={close} others={[lock, make()]} />;
    return (
      <Panel title={t(canBook ? "book.start" : canClose ? "close.start" : "look.start")}>
        {canBook ? null : <p>{t(canClose ? "close.hint" : "look.hint")}</p>}
        <div className="max-lg:hidden empty:hidden">{nearest}</div>
        {canBook ? <HowItGoes hours={me.rules.hold_hours} /> : null}
        <Others>{[make()]}</Others>
      </Panel>
    );
  })();
  const about = Boolean(look || days.length);

  const foot = React.useRef<HTMLDivElement>(null);
  const subject = `${act}|${look?.date}|${days.join()}`;
  const last = React.useRef(subject);
  React.useEffect(() => {
    if (last.current === subject) return;
    last.current = subject;
    const panel = foot.current;
    if (!panel) return;
    // A button that leaves with its panel would take the keyboard's place on the page with it.
    if (document.activeElement === document.body) panel.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    // Over a phone's calendar, the panel never hides the day it is about.
    const date = look?.date ?? days[days.length - 1];
    if (!date || getComputedStyle(panel).position !== "fixed") return;
    const cell = document.querySelector(`[data-date="${date}"]`)?.getBoundingClientRect();
    const hidden = cell ? cell.bottom + 12 - panel.getBoundingClientRect().top : 0;
    if (hidden > 0) window.scrollBy({ top: hidden, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-3">
      {/* Keeps its place while a day is open, so the calendar never moves under the thumb. */}
      {canBook ? <div className={cn("min-h-11 lg:hidden", about && "invisible")}>{nearest}</div> : null}
      <Card className="p-3! sm:p-5!">
        <BookingCalendar
          selected={picker.selected}
          looking={look?.date}
          flash={picker.flash}
          onDayClick={onDayClick}
          isSelectable={(day) => day.date >= from || canMake || !!day.requests?.length}
          notes={waiting}
          asked={asked}
          ownIds={ownIds}
          openOn={show}
          past={canMake}
        />
      </Card>
      </div>
      {/* On a phone what a day can do sits over the foot of the page, so the calendar stays in sight. */}
      <div
        ref={foot}
        aria-live="polite"
        data-action-bar={about ? "" : undefined}
        className={cn(
          "lg:sticky lg:top-24",
          about &&
            "max-lg:fixed max-lg:inset-x-2.5 max-lg:bottom-2.5 max-lg:z-40 max-lg:mx-auto max-lg:max-h-[72svh] max-lg:max-w-lg max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:rounded-4xl max-lg:shadow-[var(--shadow-float)] md:max-lg:bottom-24",
        )}
      >
        {panel}
      </div>
      {about ? <div aria-hidden="true" className="h-[56svh] lg:hidden" /> : null}
    </div>
  );
}

function Panel({ tone, title, onClose, children }: { tone?: keyof typeof GROUND; title: React.ReactNode; onClose?: () => void; children: React.ReactNode }) {
  const t = useTranslations("booking");
  return (
    <Card className={cn("rounded-4xl p-4! sm:p-6!", tone && cn(GROUND[tone], "border-transparent"))}>
      <div className="flex flex-col gap-3 text-[15px] leading-relaxed text-pretty sm:gap-4 sm:text-[16px]">
        <div className="flex items-start gap-2">
          <h2 tabIndex={-1} className="min-w-0 flex-1 text-[21px] outline-none leading-tight font-black text-balance sm:text-[25px]">{title}</h2>
          {onClose ? (
            <IconButton label={t("closePanel")} onClick={onClose} className="-my-1.5 -me-2">
              <X className="size-5" />
            </IconButton>
          ) : null}
        </div>
        {children}
      </div>
    </Card>
  );
}

/** What else the day can be used for, for the few who may. Nothing when they may not. */
function Others({ children }: { children: React.ReactNode[] }) {
  const t = useTranslations("booking");
  const items = children.filter(Boolean);
  if (!items.length) return null;
  return (
    <>
      <div className="text-ink-2 before:bg-line-strong after:bg-line-strong flex items-center gap-3.5 text-[15px] font-bold before:h-px before:flex-1 after:h-px after:flex-1">{t("or")}</div>
      <div className="flex flex-col gap-2">
        {items.map((item, i) => (
          <React.Fragment key={i}>{item}</React.Fragment>
        ))}
      </div>
    </>
  );
}

/** The picked days as they'd be torn off a wall calendar. */
function DayTiles({ days }: { days: readonly string[] }) {
  const fmt = useFormatters();
  const part = (date: string, options: Intl.DateTimeFormatOptions) => fmt.custom(new Date(`${date}T12:00:00`), options);
  return (
    <ul className="flex flex-wrap gap-2">
      {days.map((date) => (
        <li key={date} className="bg-primary text-primary-foreground tabular flex min-w-[62px] flex-col items-center rounded-[16px] px-2.5 py-1.5 leading-tight sm:min-w-[70px] sm:px-3 sm:py-2">
          <span className="text-[12.5px] font-bold sm:text-[13px]">{part(date, { weekday: "long" })}</span>
          <b className="text-[21px] leading-none sm:text-[27px]">{part(date, { day: "numeric" })}</b>
          <span className="text-[12.5px] font-bold sm:text-[13px]">{part(date, { month: "long" })}</span>
        </li>
      ))}
    </ul>
  );
}

/** What booking starts, for someone who has never done it. */
function HowItGoes({ hours }: { hours: number }) {
  const t = useTranslations("booking.how");
  const steps = ["book", "write", "prepare", "publish"] as const;
  return (
    <ol className="flex flex-col">
      {steps.map((step, i) => (
        <li key={step} className="relative flex gap-3 pb-4 leading-normal last:pb-0">
          {i < steps.length - 1 ? <span aria-hidden="true" className="bg-blue-soft absolute start-[11px] top-6 bottom-0 w-[3px]" /> : null}
          <span className="bg-blue-soft text-blue-ink relative grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-bold">{i + 1}</span>
          <span>{t(step, { hours })}</span>
        </li>
      ))}
    </ol>
  );
}

/** Which department it is for. Someone else's is always a deliberate pick, only for whoever may book for the whole club. */
function useBookingDepartment(me: PipelineMe, ownIds: ReadonlySet<number>) {
  const t = useTranslations("booking");
  const departmentName = useDepartmentName();
  const own = me.departments.filter((d) => ownIds.has(d.id));
  const { can } = useAccess();
  const others = me.departments.filter((d) => !ownIds.has(d.id) && can("pipeline.request", d.id));
  const [id, setId] = React.useState(() => (own[0] ? String(own[0].id) : ""));
  const field =
    own.length + others.length > 1 ? (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="book-department">{t("department")}</Label>
        <Select value={id} onValueChange={setId}>
          <SelectTrigger id="book-department" className="w-full">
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
  return { id: id ? Number(id) : null, field };
}

function BookForm({ me, ownIds, days, onClose, others }: { me: PipelineMe; ownIds: ReadonlySet<number>; days: string[]; onClose: () => void; others: React.ReactNode[] }) {
  const t = useTranslations("booking");
  const words = useJourneyWords();
  const now = useNow();
  const router = useRouter();
  const book = useBookRequest();
  const over = useBookOver(me);
  const department = useBookingDepartment(me, ownIds);

  const onBook = async () => {
    if (!department.id) return;
    const departmentId = department.id;
    try {
      await over.guard(days, undefined, async (bumps) => {
        try {
          const request = await book.mutateAsync({ departmentId, dates: days, bumps });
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

  const one = days.length === 1;
  const max = me.rules.max_booking_days;
  if (days.length > max)
    return (
      <Panel tone="yellow" title={t(isApart(days) ? "daysApart" : "days", { count: days.length })} onClose={onClose}>
        <p>{t("limit", { max })}</p>
        <Others>{others}</Others>
      </Panel>
    );
  return (
    <>
      {over.dialog}
      <Panel tone="yellow" title={one ? words.day(days[0]) : t(isApart(days) ? "daysApart" : "days", { count: days.length })} onClose={onClose}>
        {one ? null : <DayTiles days={days} />}
        {department.field}
        {/* Its hour moves every minute, which nobody needs read out again. */}
        <p aria-live="off">{t.rich(one ? "book.meansOne" : "book.means", { when: words.when(new Date(now + me.rules.hold_hours * 3_600_000).toISOString()), b: (c) => <b>{c}</b> })}</p>
        <Button loading={book.isPending} size="xl" onClick={onBook} disabled={!department.id || book.isPending}>
          <CalendarPlus />
          {t("book.button")}
        </Button>
        {one ? <p className="text-[15px]">{t("book.more")}</p> : null}
        <Others>{others}</Others>
      </Panel>
    </>
  );
}

function Anyway({ main = false, onClick }: { main?: boolean; onClick: () => void }) {
  const t = useTranslations("booking.no");
  return (
    <Button size={main ? "xl" : "lg"} variant={main ? "default" : "outline"} className="w-full" onClick={onClick}>
      <CalendarPlus />
      {t("anyway")}
    </Button>
  );
}

/** A day with an event on it: whose it is. */
function Taken({ day, onClose, actions, others, footer }: { day: CalendarDay; onClose: () => void; actions: React.ReactNode; others: React.ReactNode[]; footer: React.ReactNode }) {
  const t = useTranslations("booking.no");
  const words = useJourneyWords();
  const to = useTranslations("booking.open");
  const departmentName = useDepartmentName();
  const { can } = useAccess();
  const events = day.requests ?? [];
  const [event] = events;
  return (
    <Panel tone="blue" title={event.title ? <bdi>{event.title}</bdi> : t("untitled")} onClose={onClose}>
      <p>{t(day.status === "held" ? "held" : "taken", { department: isolate(departmentName(event.department)), day: words.day(day.date) })}</p>
      {day.status === "banned" ? <p>{to("also", { reason: isolate(day.reason ?? "") })}</p> : null}
      {actions}
      {events.map((one) =>
        can("pipeline.view_all") || can("pipeline.request", one.department.id) ? (
          <Button key={one.id} asChild size="lg" variant="outline" className="w-full">
            <Link href={`/pipeline/requests/${one.id}`}>
              {events.length > 1 ? <span className="truncate">{t("openNamed", { name: isolate(one.title || t("untitled")) })}</span> : t("open")}
            </Link>
          </Button>
        ) : null,
      )}
      <Others>{others}</Others>
      {footer}
    </Panel>
  );
}

/** A closed day: why, and opening it for whoever closes days. */
function Closed({
  day,
  editing,
  onEdit,
  onClose,
  onDone,
  others,
  footer,
  children,
}: {
  day: CalendarDay;
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
  onDone: () => void;
  others: React.ReactNode[];
  footer: React.ReactNode;
  /** For who can't open it: another day, or asking for this one. */
  children: React.ReactNode;
}) {
  const t = useTranslations("booking.open");
  const words = useJourneyWords();
  const { can } = useAccess();
  const block = useBlockMutation();
  const [reason, setReason] = React.useState(day.reason ?? "");
  const busy = block.isPending;
  const mayOpen = can("pipeline.bans");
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
    <Panel tone="blue" title={t("title", { day: words.day(day.date) })} onClose={onClose}>
      {editing ? (
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => block.mutateAsync({ blockId: day.block_id!, reason: reason.trim() }), t("reasonSaved"));
          }}
        >
          <Label htmlFor="closed-reason">{t("reason")}</Label>
          <div className="flex gap-2">
            <Input id="closed-reason" autoFocus value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
            <Button type="submit" loading={block.isPending} disabled={busy || !reason.trim()}>
              {t("save")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-start gap-1">
          <p className="min-w-0 flex-1">{day.blocked_by ? t("why", { name: isolate(day.blocked_by.name), reason: isolate(day.reason ?? "") }) : day.reason}</p>
          {mayOpen && day.block_id ? (
            <IconButton size="sm" label={t("edit")} onClick={onEdit}>
              <Pencil />
            </IconButton>
          ) : null}
        </div>
      )}
      {mayOpen ? (
        <div className="flex flex-col gap-2">
          <OpenDay main date={day.date} onDone={onDone} />
          {day.block_id ? (
            <Button size="lg" variant="outline" disabled={busy} onClick={() => run(() => block.mutateAsync({ blockId: day.block_id! }), t("openedAll"))}>
              {t("all")}
            </Button>
          ) : null}
        </div>
      ) : (
        children
      )}
      <Others>{others}</Others>
      {footer}
    </Panel>
  );
}

function OpenDay({ date, main = false, onDone }: { date: string; main?: boolean; onDone: () => void }) {
  const t = useTranslations("booking.open");
  const ban = useBanDays();
  const onOpen = async () => {
    try {
      await ban.mutateAsync({ dates: [date], unban: true });
      toast.success(t("opened"));
      onDone();
    } catch (error) {
      toast.error(message(error, t("failed")));
    }
  };
  return (
    <Button size={main ? "xl" : "lg"} variant={main ? "default" : "outline"} className="w-full" loading={ban.isPending} disabled={ban.isPending} onClick={onOpen}>
      <LockOpen />
      {t("day")}
    </Button>
  );
}

/** Asking Logistics for a day that is too soon or closed, with the days already picked when they still fit one event. */
function AskForm({ me, ownIds, dates, onClose, onDone }: { me: PipelineMe; ownIds: ReadonlySet<number>; dates: string[]; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("booking.ask");
  const words = useJourneyWords();
  const ask = useAskException();
  const department = useBookingDepartment(me, ownIds);
  const waiting = useBookingExceptions({ pending: true }).data?.find((x) => x.department.id === department.id);
  const [reason, setReason] = React.useState("");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!department.id) return;
    try {
      await ask.mutateAsync({ department_id: department.id, dates, reason: reason.trim() });
      toast.success(t("sent"));
      onDone();
    } catch (error) {
      toast.error(message(error, t("failed")));
    }
  };
  return (
    <Panel tone="blue" title={dates.length > 1 ? t("titleDays", { count: dates.length }) : t("title", { day: words.day(dates[0]) })} onClose={onClose}>
      <form onSubmit={send} className="flex flex-col gap-3 sm:gap-4">
        {dates.length > 1 ? <DayTiles days={dates} /> : null}
        {department.field}
        {waiting ? (
          <p className="font-bold">{t("already")}</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ask-reason">{t("why")}</Label>
            <Textarea id="ask-reason" rows={3} maxLength={500} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("placeholder")} />
          </div>
        )}
        <Button loading={ask.isPending} type="submit" size="xl" disabled={!reason.trim() || !department.id || !!waiting || ask.isPending}>
          <Send className="rtl:-scale-x-100" />
          {t("send")}
        </Button>
      </form>
    </Panel>
  );
}

/** Closing days with one reason. A long run (exams, a holiday) is said by its last day instead of being picked one by one. */
function CloseForm({ days, onClose, onDone }: { days: string[]; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("booking");
  const words = useJourneyWords();
  const ban = useBanDays();
  const [reason, setReason] = React.useState("");
  const [last, setLast] = React.useState(days[days.length - 1]);
  const run = !isApart(days);
  // What closing costs is only known once these very days are loaded, so nothing closes before that.
  const { data, error: unread } = usePipelineCalendar(days[0], last);
  const range = run ? daysBetween(days[0], last) : days;
  const byDate = new Map(data?.days.map((d) => [d.date, d]));
  const closing = range.filter((date) => byDate.get(date)?.status !== "banned");
  const hit = closing.filter((date) => byDate.get(date)?.requests?.length).length;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await ban.mutateAsync({ dates: closing, reason: reason.trim() });
      toast.success(t("close.done", { count: result.count }));
      onDone();
    } catch (error) {
      toast.error(message(error, t("failed")));
    }
  };
  return (
    <Panel tone="red" title={!data ? t("close.days") : closing.length === 1 ? t("close.titleDay", { day: words.day(closing[0]) }) : t("close.titleDays", { days: t("days", { count: closing.length }) })} onClose={onClose}>
      <form onSubmit={send} className="flex flex-col gap-3 sm:gap-4">
        {run ? null : <DayTiles days={days} />}
        {run ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="close-last">{t("close.last")}</Label>
            <DateField id="close-last" value={last} min={days[0]} max={format(addDays(parseISO(days[0]), 118), "yyyy-MM-dd")} onValueChange={setLast} />
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="close-reason">{t("close.why")}</Label>
          <Input id="close-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder={t("close.placeholder")} />
        </div>
        {unread ? <p className="text-red-ink font-bold">{unread.message}</p> : null}
        {hit ? (
          <p className="flex items-start gap-2.5 font-bold">
            <CalendarX2 className="mt-1 size-4 shrink-0" aria-hidden="true" />
            {t("close.hits", { count: hit })}
          </p>
        ) : null}
        <Button loading={ban.isPending} type="submit" size="xl" disabled={!data || !reason.trim() || !closing.length || ban.isPending}>
          <Lock />
          {t("close.button")}
        </Button>
      </form>
    </Panel>
  );
}
