"use client";

import { useTranslations } from "next-intl";

/**
 * Whether a member signed in themselves (green: active) or only exists because
 * an admin typed them in (neutral: inactive). Colour follows the console's
 * colour = state rule, so it comes from the state tokens, never raw palette.
 */
export function MemberStatePill({ authenticated, className }: { authenticated: boolean; className?: string }) {
  const t = useTranslations("manageMembersPage");
  return (
    <span
      className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[12px] leading-none font-bold ${
        authenticated ? "bg-green-soft text-green-ink" : "bg-surface-2 text-ink-2"
      } ${className ?? ""}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block size-2 shrink-0 rounded-full ${authenticated ? "bg-green" : "bg-ink-3"}`}
      />
      {authenticated ? t("authenticated") : t("manual")}
    </span>
  );
}
