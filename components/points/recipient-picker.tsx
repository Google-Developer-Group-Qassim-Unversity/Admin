"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { XIcon } from "lucide-react";

import { matchOptions } from "@/lib/give-points";
import { cn } from "@/lib/utils";

export interface RecipientOption {
  id: number;
  label: string;
  /** Searched too, shown under the name (a member's university ID). */
  hint?: string | null;
}

/**
 * Picked recipients as removable pills, then a text field: typing part of a
 * name lists the matches right under it. Enter or a tap takes the highlighted
 * one; Backspace on an empty field drops the last pill. The list sits in the
 * flow (not a popover), so it never gets clipped inside the sheet.
 */
export function RecipientPicker({
  options,
  value,
  onChange,
  placeholder,
  disabled,
  invalid,
}: {
  options: RecipientOption[];
  value: number[];
  onChange: (ids: number[]) => void;
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const t = useTranslations("givePoints");
  const id = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [typed, setTyped] = React.useState("");
  const [active, setActive] = React.useState(0);
  const byId = React.useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);
  const matches = React.useMemo(() => matchOptions(options, typed, value), [options, typed, value]);

  const pick = (option: RecipientOption) => {
    onChange([...value, option.id]);
    setTyped("");
    setActive(0);
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && matches.length) {
      e.preventDefault();
      setActive((i) => (i + 1) % matches.length);
    } else if (e.key === "ArrowUp" && matches.length) {
      e.preventDefault();
      setActive((i) => (i - 1 + matches.length) % matches.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (matches[active]) pick(matches[active]);
    } else if (e.key === "Escape" && typed) {
      e.stopPropagation();
      setTyped("");
    } else if (e.key === "Backspace" && !typed && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div
        className={cn(
          "bg-card flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg p-1.5 shadow-[inset_0_0_0_1px_var(--input)] focus-within:shadow-[inset_0_0_0_2px_var(--ring)]",
          invalid && "shadow-[inset_0_0_0_1px_var(--red)]",
          disabled && "opacity-60",
        )}
        onClick={() => inputRef.current?.focus()}
      >
        {value.map((recipient) => {
          const label = byId.get(recipient)?.label ?? `#${recipient}`;
          return (
            <span key={recipient} className="bg-surface-2 flex min-h-8 items-center gap-1 rounded-full ps-2.5 text-sm font-bold">
              <bdi>{label}</bdi>
              <button
                type="button"
                disabled={disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(value.filter((v) => v !== recipient));
                }}
                className="text-ink-2 hover:text-foreground tap-area grid size-8 place-items-center rounded-full"
                aria-label={t("remove", { name: label })}
              >
                <XIcon className="size-3.5" />
              </button>
            </span>
          );
        })}
        <input
          ref={inputRef}
          value={typed}
          disabled={disabled}
          onChange={(e) => {
            setTyped(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={value.length ? undefined : placeholder}
          className="placeholder:text-ink-3 min-w-[8rem] flex-1 bg-transparent px-1.5 text-base outline-none"
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={matches[active] ? `${id}-${matches[active].id}` : undefined}
          aria-autocomplete="list"
          dir="auto"
          autoComplete="off"
          enterKeyHint="done"
        />
      </div>
      {typed.trim() ? (
        <ul id={`${id}-list`} role="listbox" aria-label={t("suggestions")} className="bg-card ring-line rounded-lg ring-1">
          {matches.length === 0 ? (
            <li className="text-ink-2 px-3 py-2.5 text-sm">{t("noMatch")}</li>
          ) : (
            matches.map((option, i) => (
              <li
                key={option.id}
                id={`${id}-${option.id}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(option)}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "border-line flex min-h-11 cursor-pointer flex-col justify-center border-b px-3 py-1.5 text-sm last:border-b-0",
                  i === active && "bg-surface-2",
                )}
              >
                <bdi className="font-bold">{option.label}</bdi>
                {option.hint ? <span className="text-ink-3 tabular text-xs">{option.hint}</span> : null}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
