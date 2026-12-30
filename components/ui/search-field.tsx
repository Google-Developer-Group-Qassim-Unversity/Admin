"use client";

import * as React from "react";
import { LoaderCircle, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Where you type to narrow a list. Its glass turns while results are on the way, and one tap (or Escape) clears it. */
export function SearchField({
  value,
  onValueChange,
  placeholder,
  loading = false,
  className,
  onKeyDown,
  ref,
  ...props
}: Omit<React.ComponentProps<"input">, "value" | "onChange" | "type" | "placeholder"> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Also its name for a screen reader. */
  placeholder: string;
  loading?: boolean;
}) {
  const t = useTranslations("common.actions");
  const input = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => input.current!);
  const Icon = loading ? LoaderCircle : Search;
  return (
    <div className={cn("group/search relative w-full min-w-0", className)}>
      <Icon className={cn("text-ink-3 pointer-events-none absolute start-3.5 top-1/2 size-[18px] -translate-y-1/2 transition-colors group-focus-within/search:text-foreground", loading && "animate-spin")} aria-hidden="true" />
      <Input
        ref={input}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            // Inside a dialog, the first Escape empties the search and the next one closes.
            e.preventDefault();
            e.stopPropagation();
            onValueChange("");
          }
          onKeyDown?.(e);
        }}
        className="ps-10.5 pe-11 [&::-webkit-search-cancel-button]:hidden"
        {...props}
      />
      {value ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={t("clear")}
          onClick={() => {
            onValueChange("");
            input.current?.focus();
          }}
          className="tap-area text-ink-3 hover:bg-surface-3 hover:text-foreground absolute! end-2.5 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full transition-colors"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
