"use client";

import * as React from "react";
import { Plus, UserPlus, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { useAccess } from "@/hooks/use-access";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MemberPicker } from "@/components/member-picker";
import { parseEmailText } from "@/lib/parse-emails";
import { focusNext } from "@/lib/focus-window";
import { useFormatters } from "@/lib/format";
import { Count } from "@/components/gdg";
import { Label } from "@/components/ui/label";
import { IconButton } from "@/components/ui/icon-button";
import type { BlastGuaranteedRecipientInput, Member } from "@/lib/api-types";

export interface RecipientEntry {
  name: string;
  email: string;
  member_id?: number;
}

/** What the blast and direct endpoints take for a person: a member by id, anyone else by address. */
export const toRecipientInput = (r: RecipientEntry): BlastGuaranteedRecipientInput =>
  r.member_id ? { member_id: r.member_id } : { email: r.email, name: r.name };

/**
 * A list of people: picked from the members search, or pasted as a list of
 * addresses (commas, spaces or new lines between them). Duplicates are dropped.
 */
export function RecipientsField({
  id,
  label,
  hint,
  value,
  onChange,
  onDraftChange,
  disabled,
}: {
  id: string;
  label: string;
  hint?: string;
  value: RecipientEntry[];
  onChange: (next: RecipientEntry[]) => void;
  onDraftChange?: (hasDraft: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("manageEmails.recipients");
  const { can } = useAccess();
  const tc = useTranslations("common.actions");
  const [pasted, setPasted] = React.useState("");
  const fmt = useFormatters();
  const parsed = React.useMemo(() => parseEmailText(pasted), [pasted]);
  const alreadyAdded = new Set(value.map((r) => r.email.toLowerCase()));
  const repeated = parsed.duplicates + parsed.emails.filter((r) => alreadyAdded.has(r.email)).length;
  const freshCount = parsed.emails.filter((r) => !alreadyAdded.has(r.email)).length;
  const list = React.useRef<HTMLUListElement>(null);
  const [pickerOpen, setPickerOpen] = React.useState(false);

  const add = (entries: RecipientEntry[]) => {
    const seen = new Set(value.map((r) => r.email.toLowerCase()));
    const fresh = entries.filter((r) => {
      const key = r.email.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    onChange([...value, ...fresh]);
    return fresh.length;
  };

  const changePasted = (text: string) => {
    setPasted(text);
    onDraftChange?.(text.trim().length > 0);
  };

  const addPasted = () => {
    add(parsed.emails.map(({ email, name }) => ({ name: name || email, email })));
    changePasted(parsed.invalid.join("\n"));
    document.getElementById(id)?.focus();
  };

  const addMembers = (members: Member[]) => {
    add(members.map((m) => ({ name: m.name, email: m.email, member_id: m.id })));
  };

  // Only what there is: a line of zeros says nothing.
  const summary = [
    t("parsedAddresses", { count: freshCount, total: fmt.number(freshCount) }),
    repeated ? t("parsedDuplicates", { count: repeated, total: fmt.number(repeated) }) : null,
    parsed.invalid.length ? t("parsedInvalid", { count: parsed.invalid.length, total: fmt.number(parsed.invalid.length) }) : null,
  ].filter((part) => part !== null);

  return (
    <div data-recipients="" className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        {value.length > 0 && <Count>{fmt.number(value.length)}</Count>}
      </Label>
      {hint && <p className="text-ink-2 -mt-1 text-[14px]">{hint}</p>}
      <Textarea
        id={id}
        dir="auto"
        inputMode="email"
        autoComplete="off"
        enterKeyHint="done"
        placeholder={t("pastePlaceholder")}
        value={pasted}
        onChange={(e) => changePasted(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            addPasted();
          }
        }}
        disabled={disabled}
        aria-describedby={`${id}-summary ${id}-invalid`}
        className="min-h-20 resize-y"
      />
      <div className="flex flex-wrap items-center gap-2">
        <p id={`${id}-summary`} role="status" className="text-ink-2 min-w-0 flex-1 text-[14px]">
          {pasted.trim() ? summary.join(t("comma")) : null}
        </p>
        {can("members.view") && (
          <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)} disabled={disabled}>
            <UserPlus />
            {t("pickMembers")}
          </Button>
        )}
        {pasted.trim() ? (
          <Button type="button" size="sm" onClick={addPasted} disabled={disabled || freshCount === 0}>
            <Plus />
            {t("add")}
          </Button>
        ) : null}
      </div>
      <div id={`${id}-invalid`}>
        {parsed.invalid.length > 0 && <p className="text-red-ink text-[13px]">
          {t("invalidHint")} {parsed.invalid.map((token, i) => <React.Fragment key={i}><bdi className="break-all">{token}</bdi>{i < parsed.invalid.length - 1 ? ", " : ""}</React.Fragment>)}
        </p>}
      </div>
      {value.length > 0 && (
        <ul ref={list} className="border-line divide-line max-h-56 divide-y overflow-y-auto overscroll-contain rounded-lg border">
          {value.map((r, index) => (
            <li key={r.email} className="flex items-center gap-2 py-1 ps-3 pe-1">
              <span className="flex min-w-0 flex-1 flex-col">
                {r.name !== r.email && (
                  <span className="truncate text-sm font-bold">
                    <bdi>{r.name}</bdi>
                  </span>
                )}
                <span className="text-ink-2 truncate text-[13px]">
                  <bdi>{r.email}</bdi>
                </span>
              </span>
              <IconButton
                label={tc("remove")} size="sm"
                onClick={() => {
                  onChange(value.filter((x) => x.email !== r.email));
                  focusNext(() => list.current?.querySelectorAll("button")[Math.min(index, value.length - 2)] ?? document.getElementById(id));
                }}
                disabled={disabled}
              >
                <X />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <MemberPicker open={pickerOpen} onOpenChange={setPickerOpen} title={t("pickMembers")} multiple excludedIds={value.flatMap((r) => r.member_id ?? [])} onPick={addMembers} />
    </div>
  );
}
