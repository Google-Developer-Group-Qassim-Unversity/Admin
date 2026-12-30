"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SignOutButton, useUser } from "@clerk/nextjs";
import { useTranslations } from "next-intl";

import { MessageShell } from "@/components/entry-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isolate } from "@/lib/format";
import { Faces } from "@/components/flood-card";

/**
 * Where the middleware sends anyone it will not let in.
 *
 * - `not_staff`: signed in, but not on this semester's roster. Says which
 *   account they used and who can add them, since most are new team members.
 * - `unavailable`: access could not be checked (the backend did not answer).
 * - no reason: not signed in.
 */
export default function AccessDeniedPage() {
  const reason = useSearchParams().get("reason");
  const t = useTranslations("accessDenied");
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress;

  if (reason === "not_staff") {
    return (
      <Message
        title={t("notStaff.title")}
        description={email ? t("notStaff.description", { email: isolate(email) }) : t("notStaff.descriptionNoEmail")}
        actions={
          <>
            {/* A full load: the middleware asks again who is on the roster. */}
            <Button asChild size="lg">
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/">{t("notStaff.retry")}</a>
            </Button>
            <SignOutButton redirectUrl="/sign-in">
              <Button variant="outline" size="lg">{t("notStaff.signOut")}</Button>
            </SignOutButton>
          </>
        }
      >
        <Card as="div" className="mt-6 w-full p-5! text-start">
          <h2 className="text-[17px] font-extrabold">{t("notStaff.askTitle")}</h2>
          <p className="text-ink-2 mt-1 text-[15px] leading-relaxed">{t("notStaff.ask")}</p>
        </Card>
      </Message>
    );
  }

  if (reason === "unavailable") {
    return (
      <Message
        title={t("unavailable.title")}
        description={t("unavailable.description")}
        actions={
          <Button asChild size="lg">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">{t("unavailable.retry")}</a>
          </Button>
        }
      />
    );
  }

  return (
    <Message
      title={t("default.title")}
      description={t("default.description")}
      actions={
        <Button asChild size="lg">
          <Link href="/sign-in">{t("signInButton")}</Link>
        </Button>
      }
    />
  );
}

function Message({ title, description, actions, children }: { title: string; description: string; actions: React.ReactNode; children?: React.ReactNode }) {
  return (
    <MessageShell>
      <Faces mood="lost" className="h-28" />
      <h1 className="mt-7 text-[34px] leading-tight font-black text-balance">{title}</h1>
      <p className="text-ink-2 mt-2 text-[17px] leading-relaxed text-pretty [overflow-wrap:anywhere]">{description}</p>
      {children}
      <div className="mt-7 flex w-full flex-wrap justify-center gap-3 *:flex-1 sm:*:flex-none">{actions}</div>
    </MessageShell>
  );
}
