"use client";

import { useTranslations } from "next-intl";

import { Chip } from "@/components/ui/chip";

/** Whether a member signed in themselves (green) or only exists because an admin typed them in. */
export function MemberStatePill({ authenticated }: { authenticated: boolean }) {
  const t = useTranslations("manageMembersPage");
  return (
    <Chip tone={authenticated ? "green" : "neutral"} dot>
      {authenticated ? t("authenticated") : t("manual")}
    </Chip>
  );
}
