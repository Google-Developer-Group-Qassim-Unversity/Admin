"use client";

import { Button } from "@/components/ui/button";
import { CheckCheck, X, Loader2, MailMinus } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

interface SelectedRowsActionsProps {
  selectedCount: number;
  allAccepted: boolean;
  onAcceptSelected: () => void;
  isLoading?: boolean;
  canResetEmailSent?: boolean;
  onResetEmailSent?: () => void;
  /**
   * `inline` sits in the desktop toolbar. `floating` is the phone bulk bar:
   * pinned just above the bottom tab bar, so the action stays in thumb reach
   * while the admin scrolls and ticks rows.
   */
  variant?: "inline" | "floating";
  onClearSelection?: () => void;
  className?: string;
}

export function SelectedRowsActions({
  selectedCount,
  allAccepted,
  onAcceptSelected,
  isLoading = false,
  canResetEmailSent = false,
  onResetEmailSent,
  variant = "inline",
  onClearSelection,
  className,
}: SelectedRowsActionsProps) {
  const t = useTranslations("responses");
  if (selectedCount === 0) {
    return null;
  }

  const floating = variant === "floating";

  return (
    <div
      data-action-bar={floating ? "" : undefined}
      role={floating ? "region" : undefined}
      aria-label={floating ? t("selectedCount", { count: selectedCount }) : undefined}
      className={cn(
        "flex flex-wrap items-center gap-2",
        floating &&
          "bg-card border-line fixed inset-x-0 bottom-0 z-30 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        className
      )}
    >
      {floating && onClearSelection ? (
        <Button
          variant="ghost"
          size="icon"
          onClick={onClearSelection}
          aria-label={t("clearSelection")}
          className="-ms-2 shrink-0"
        >
          <X className="h-4 w-4" />
        </Button>
      ) : null}
      <span className={cn("tabular text-sm text-ink-2", floating && "flex-1 font-bold text-foreground")}>
        {t("selectedCount", { count: selectedCount })}
      </span>
      <div className={cn("flex gap-2", floating && "w-full flex-wrap *:flex-1")}>
        <Button
          variant={allAccepted ? "destructive" : "default"}
          size={floating ? "lg" : "sm"}
          onClick={onAcceptSelected}
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("processing")}
            </>
          ) : allAccepted ? (
            <>
              <X className="h-4 w-4" />
              {t("removeAcceptance")}
            </>
          ) : (
            <>
              <CheckCheck className="h-4 w-4" />
              {t("acceptSelected")}
            </>
          )}
        </Button>
        {onResetEmailSent && (
          <Button
            variant="outline"
            size={floating ? "lg" : "sm"}
            onClick={onResetEmailSent}
            disabled={isLoading || !canResetEmailSent}
          >
            <MailMinus className="size-4" />
            {t("clearEmailSent")}
          </Button>
        )}
      </div>
    </div>
  );
}
