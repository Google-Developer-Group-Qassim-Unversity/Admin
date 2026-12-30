"use client";

import * as React from "react";
import { Plus, UserPlus, X } from "lucide-react";
import { useTranslations } from "next-intl";

import type { RecipientRow } from "@/app/manage-emails/types";
import { SectionHead } from "@/components/gdg";
import { MemberAvatar } from "@/components/member-avatar";
import { MemberPicker } from "@/components/member-picker";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { useAccess } from "@/hooks/use-access";
import { focusNext } from "@/lib/focus-window";

export const isCompleteRow = (row: RecipientRow) => Boolean(row.member_id || (row.name.trim() && row.email.trim()));

/**
 * Who gets it, when each person needs a name and a gender as well as an
 * address: members picked from the list, which bring their own, and anyone
 * else typed in by hand.
 */
export function RecipientRows({ value, onChange, disabled }: { value: RecipientRow[]; onChange: (rows: RecipientRow[]) => void; disabled?: boolean }) {
  const t = useTranslations("recipientRows");
  const tf = useTranslations("common.fields");
  const tc = useTranslations("common.actions");
  const { can } = useAccess();
  const id = React.useId();
  const [picking, setPicking] = React.useState(false);
  const section = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const change = (index: number, patch: Partial<RecipientRow>) => onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const addByHand = () => {
    onChange([...value, { name: "", email: "", gender: "Male" }]);
    // Ready to type in, once the row is there.
    focusNext(() => list.current?.querySelector<HTMLInputElement>("li:last-child input"));
  };

  const remove = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
    // On to the next one's, or back to the start once there is nobody.
    focusNext(() => list.current?.children[Math.min(index, value.length - 2)]?.querySelector<HTMLElement>("[data-remove]") ?? section.current?.querySelector("button"));
  };

  return (
    <section ref={section} aria-labelledby={id}>
      <SectionHead
        id={id}
        as="h3"
        title={t("title")}
        count={value.filter(isCompleteRow).length || undefined}
        action={
          <>
            <Button type="button" variant="outline" size="sm" onClick={addByHand} disabled={disabled}>
              <Plus />
              {t("byHand")}
            </Button>
            {can("members.view") ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)} disabled={disabled}>
                <UserPlus />
                {t("fromMembers")}
              </Button>
            ) : null}
          </>
        }
      />
      {value.length === 0 ? (
        <EmptyState size="line" className="bg-surface-2 rounded-lg px-4!">{t("empty")}</EmptyState>
      ) : (
        <ul ref={list} className="border-line border-t">
          {value.map((row, index) => (
            <li key={index} className="border-line flex items-start gap-3 border-b py-2.5">
              {row.member_id ? (
                <>
                  <MemberAvatar name={row.name} />
                  <span className="min-w-0 flex-1">
                    <span className="cut-name block truncate text-[15px] font-bold"><bdi>{row.name}</bdi></span>
                    <span className="text-ink-2 block truncate text-[13px]"><bdi>{row.email}</bdi></span>
                  </span>
                </>
              ) : (
                <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <Input value={row.name} dir="auto" autoComplete="off" aria-label={tf("name")} placeholder={tf("name")} disabled={disabled} onChange={(e) => change(index, { name: e.target.value })} />
                  <Input type="email" inputMode="email" autoComplete="off" value={row.email} aria-label={tf("email")} placeholder={tf("email")} disabled={disabled} onChange={(e) => change(index, { email: e.target.value })} />
                  <Toggle
                    fit
                    label={tf("gender")}
                    value={row.gender}
                    onValueChange={(gender) => change(index, { gender })}
                    options={[
                      { value: "Male", label: tf("male") },
                      { value: "Female", label: tf("female") },
                    ]}
                    disabled={disabled}
                  />
                </div>
              )}
              <IconButton data-remove="" label={row.name ? t("remove", { name: row.name }) : tc("remove")} onClick={() => remove(index)} disabled={disabled} className="text-ink-2">
                <X />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <MemberPicker
        open={picking}
        onOpenChange={setPicking}
        title={t("fromMembers")}
        multiple
        excludedIds={value.flatMap((row) => row.member_id ?? [])}
        onPick={(members) => onChange([...value, ...members.map((m) => ({ name: m.name, email: m.email, gender: m.gender as RecipientRow["gender"], member_id: m.id }))])}
      />
    </section>
  );
}
