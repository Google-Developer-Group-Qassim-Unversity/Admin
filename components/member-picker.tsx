"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";

import { RowsSkeleton } from "@/components/gdg";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/ui/search-field";
import { FOCUS, FOCUS_INSIDE } from "@/components/ui/styles";
import { useMembers } from "@/hooks/use-members";
import type { Member } from "@/lib/api-types";
import { useFuzzySearch } from "@/lib/search-utils";
import { focusNext } from "@/lib/focus-window";
import { cn } from "@/lib/utils";

const PAGE = 50;
const NOBODY: number[] = [];
const NO_MEMBERS: Member[] = [];

interface MemberPickerProps {
  title: string;
  /** Pick as many as they like. Without it, picking someone replaces the last pick. */
  multiple?: boolean;
  /** Already in, so not offered. */
  excludedIds?: number[];
  /** What the button does with them. It waits for a press: what follows often happens at once. */
  confirmLabel?: string;
  onPick: (members: Member[]) => void;
}

/**
 * Choose one person or several from everyone with an account. People are marked
 * where they stand in the list, so it never jumps under the finger; with
 * `multiple`, whoever is picked is also held under it while the search moves on.
 */
export function MemberPicker({ open, onOpenChange, ...props }: MemberPickerProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="flex h-[88dvh] flex-col overflow-hidden! pb-0! sm:h-[min(42rem,85dvh)]">
        <DialogHeader className="pe-8">
          <DialogTitle>{props.title}</DialogTitle>
        </DialogHeader>
        {/* Inside the window, so each opening starts fresh. */}
        <Picker {...props} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Picker({ multiple = false, excludedIds = NOBODY, confirmLabel, onPick, onClose }: MemberPickerProps & { onClose: () => void }) {
  const t = useTranslations("memberPicker");
  const tc = useTranslations("common.actions");
  const members = useMembers();
  const [search, setSearch] = React.useState("");
  const [picked, setPicked] = React.useState<Member[]>([]);
  const [shown, setShown] = React.useState(PAGE);
  // The window stays pressable while it slides away, and this must happen once.
  const done = React.useRef(false);
  const chips = React.useRef<HTMLUListElement>(null);
  const footer = React.useRef<HTMLDivElement>(null);

  // Compared by its ids: callers build the list as they render.
  const excluded = excludedIds.join();
  const everyone = React.useMemo(() => {
    const out = new Set(excluded.split(",").map(Number));
    return (members.data ?? NO_MEMBERS).filter((m) => !out.has(m.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [members.data, excluded]);
  const found = useFuzzySearch(everyone, search, ["name", "uni_id", "email"]);
  const isPicked = (member: Member) => picked.some((p) => p.id === member.id);
  const toggle = (member: Member) =>
    setPicked((now) => (now.some((p) => p.id === member.id) ? now.filter((p) => p.id !== member.id) : multiple ? [...now, member] : [member]));

  return (
    <>
      <SearchField
        value={search}
        onValueChange={(value) => {
          setSearch(value);
          setShown(PAGE);
        }}
        placeholder={t("search")}
      />

      <div className="border-line -mx-(--dialog-px) -my-1 min-h-0 flex-1 overflow-y-auto overscroll-contain border-y">
        {members.isPending ? (
          <div role="status" aria-label={t("loading")} className="px-(--dialog-px)">
            <RowsSkeleton rows={6} />
          </div>
        ) : members.error ? (
          <div role="alert">
            <EmptyState mood="lost" action={<Button variant="outline" onClick={() => void members.refetch()}>{tc("retry")}</Button>}>
              {t("loadFailed")}
            </EmptyState>
          </div>
        ) : found.length === 0 ? (
          <EmptyState size="line">{t(search.trim() ? "noneFound" : "nobody")}</EmptyState>
        ) : (
          <ul>
            {found.slice(0, shown).map((member) => {
              const on = isPicked(member);
              return (
                <li key={member.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(member)}
                    className={cn(
                      FOCUS_INSIDE,
                      "group/pick border-line flex min-h-15 w-full cursor-pointer items-center gap-3 border-b px-(--dialog-px) py-2 text-start transition-colors",
                      on ? "bg-picked/60 hover:bg-picked" : "hover:bg-surface-2",
                    )}
                  >
                    <MemberAvatar name={member.name} />
                    <span className="min-w-0 flex-1">
                      <span className="cut-name block truncate text-[15px] font-bold"><bdi>{member.name}</bdi></span>
                      <span className="text-ink-2 tabular block truncate text-start text-[13px]"><bdi>{member.uni_id ?? member.email}</bdi></span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-5 shrink-0 place-items-center border-[1.5px] transition-colors",
                        multiple ? "rounded-[6px]" : "rounded-full",
                        on ? "bg-foreground border-foreground text-background" : "border-input group-hover/pick:border-ink-2",
                      )}
                    >
                      {on ? <Check className="size-3.5" strokeWidth={3} /> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {found.length > shown ? (
          <div className="p-3 text-center">
            <Button variant="ghost" onClick={() => setShown((n) => n + PAGE)}>{t("more")}</Button>
          </div>
        ) : null}
      </div>

      {multiple && picked.length > 0 ? (
        <ul ref={chips} aria-label={t("picked")} className="-m-1 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto p-1">
          {picked.map((member, index) => (
            <li key={member.id} className="max-w-full">
              <button
                type="button"
                aria-label={t("unpick", { name: member.name })}
                onClick={() => {
                  toggle(member);
                  focusNext(() => chips.current?.querySelectorAll("button")[Math.min(index, picked.length - 2)] ?? footer.current?.querySelector("button"));
                }}
                className={cn(FOCUS, "bg-blue-soft text-blue-ink hover:bg-surface-3 hover:text-foreground flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-full ps-3 pe-2 text-[14px] font-bold transition-colors pointer-coarse:h-10")}
              >
                <bdi className="truncate">{member.name}</bdi>
                <X className="size-4 shrink-0" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <DialogFooter ref={footer} className="pb-(--dialog-pb)">
        <Button variant="outline" onClick={onClose}>{tc("cancel")}</Button>
        <Button
          disabled={picked.length === 0}
          onClick={() => {
            if (done.current) return;
            done.current = true;
            onPick(picked);
            onClose();
          }}
        >
          {confirmLabel ?? (multiple ? t("add", { count: picked.length }) : t("choose"))}
        </Button>
      </DialogFooter>
    </>
  );
}
