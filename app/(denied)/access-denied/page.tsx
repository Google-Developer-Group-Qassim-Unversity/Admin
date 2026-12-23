"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SignOutButton } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { CloudOff, LogIn, LogOut, RotateCcw, ShieldX, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EntryShell } from "@/components/entry-shell";
import { IconTile } from "@/components/gdg";

/**
 * Where the middleware sends anyone it will not let in.
 *
 * - `not_staff`: signed in, but not on this semester's roster. Denied, full
 *   stop: no link onward, nothing about who to ask - only a way to sign out
 *   and try a different account.
 * - `unavailable`: access could not be checked (the backend did not answer).
 * - no reason: not signed in.
 */
export default function AccessDeniedPage() {
  const reason = useSearchParams().get("reason");
  const t = useTranslations("accessDenied");

  if (reason === "not_staff") {
    return (
      <Message icon={ShieldX} title={t("notStaff.title")} description={t("notStaff.switchAccount")}>
        <SignOutButton redirectUrl="/sign-in">
          <Button variant="outline" size="lg" className="w-full">
            <LogOut aria-hidden />
            {t("notStaff.signOut")}
          </Button>
        </SignOutButton>
      </Message>
    );
  }

  if (reason === "unavailable") {
    return (
      <Message icon={CloudOff} title={t("unavailable.title")} description={t("unavailable.description")}>
        <Button asChild size="lg" className="w-full">
          <Link href="/">
            <RotateCcw aria-hidden />
            {t("unavailable.retry")}
          </Link>
        </Button>
      </Message>
    );
  }

  return (
    <Message icon={LogIn} title={t("default.title")} description={t("default.description")}>
      <Button asChild size="lg" className="w-full">
        <Link href="/sign-in">{t("signInButton")}</Link>
      </Button>
    </Message>
  );
}

/** What happened and the one way on, where the sign-in form would be. */
function Message({ icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children: React.ReactNode }) {
  return (
    <EntryShell>
      <div className="flex flex-col gap-7 px-6 py-8 sm:px-10">
        <div className="flex flex-col gap-4">
          <IconTile tone="neutral" icon={icon} size="lg" />
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl leading-tight font-extrabold text-balance">{title}</h1>
            <p className="text-ink-2">{description}</p>
          </div>
        </div>
        {children}
      </div>
    </EntryShell>
  );
}
