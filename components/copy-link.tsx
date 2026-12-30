"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

/**
 * An address people take somewhere else. The text can be selected, and copying
 * answers on the button itself. `children` are the other things to do with it
 * (its QR, open it, change it), as `IconButton size="sm"`. On a phone the
 * buttons stay and `short` drops the text.
 */
export function CopyLink({
  url,
  label,
  copyLabel,
  short = false,
  className,
  children,
}: {
  url: string;
  /** What the address is, for a screen reader. */
  label: string;
  copyLabel?: string;
  short?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const t = useTranslations("common");
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error(t("copyFailed"));
    }
  };
  return (
    <div role="group" aria-label={label} className={cn("bg-card inset-ring-line-strong flex w-fit max-w-full items-center gap-0.5 rounded-lg p-1 inset-ring-1", className)}>
      <span dir="ltr" className={cn("tabular min-w-0 flex-1 cursor-text truncate ps-2.5 pe-2 text-[14px] font-medium", short && "max-sm:hidden")}>
        {url.replace(/^https?:\/\//, "")}
      </span>
      <IconButton size="sm" label={copied ? t("copied") : (copyLabel ?? t("actions.copy"))} onClick={copy}>
        {copied ? <Check key="done" className="text-green-ink animate-in zoom-in-50 motion-reduce:animate-none" strokeWidth={3} /> : <Copy />}
      </IconButton>
      {children}
      <span role="status" className="sr-only">
        {copied ? t("copied") : ""}
      </span>
    </div>
  );
}
