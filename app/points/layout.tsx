"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, ListOrdered, Plus, ScrollText, Target, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { useTranslations } from "next-intl";
import { useAccess } from "@/hooks/use-access";
import type { Perm } from "@/lib/access";

type PointsTab = {
  key: "log" | "requests" | "monthly" | "manage" | "targets";
  href: string;
  icon: typeof ScrollText;
  match: readonly string[];
  perms?: readonly Perm[];
};

const TABS: readonly PointsTab[] = [
  { key: "log", href: "/points", icon: ScrollText, match: ["/points", "/points/"], perms: ["points.custom"] },
  {
    key: "requests",
    href: "/points/requests",
    icon: Inbox,
    match: ["/points/requests"],
    perms: ["points.request", "points.request_review"],
  },
  { key: "monthly", href: "/points/monthly", icon: Award, match: ["/points/monthly"] },
  { key: "manage", href: "/points/manage", icon: ListOrdered, match: ["/points/manage"], perms: ["points.catalogue"] },
  // Monthly targets (GDG-59): only for `kpi.targets`, super admins by default.
  { key: "targets", href: "/points/targets", icon: Target, match: ["/points/targets"], perms: ["kpi.targets"] },
];

function scrollIntoViewOnMount(el: HTMLAnchorElement | null) {
  el?.scrollIntoView({ block: "nearest", inline: "center" });
}

export default function PointsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = useTranslations("pointsLayout");
  const pathname = usePathname();
  const { can } = useAccess();
  const tabs = TABS.filter((tab) => !tab.perms || tab.perms.some((perm) => can(perm)));
  const canGive = can("points.custom");
  const canRequest = can("points.request");
  const onRequests = pathname === "/points/requests";

  // The old create and edit routes only redirect; the header and tabs belong
  // to the list views.
  const isListView = TABS.some((tab) => tab.match.includes(pathname));
  if (!isListView) {
    return <div className="mx-auto w-full lg:mx-0 max-w-[1100px]">{children}</div>;
  }

  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[1100px] flex-col gap-5">
      <PageHeader title={t("title")} description={t("subtitle")}>
        {onRequests && canRequest ? (
          <Button asChild>
            <Link href="/points/requests?new=1" scroll={false}>
              <Plus />
              {t("request")}
            </Link>
          </Button>
        ) : canGive ? (
          <Button asChild>
            {/* The log opens its Give points sheet from ?give=1. */}
            <Link href="/points?give=1" scroll={false}>
              <Plus />
              {t("give")}
            </Link>
          </Button>
        ) : canRequest ? (
          <Button asChild>
            <Link href="/points/requests?new=1" scroll={false}>
              <Plus />
              {t("request")}
            </Link>
          </Button>
        ) : null}
      </PageHeader>

      {/* Ink-underlined section tabs. On a phone they stick under the top bar
          and scroll sideways instead of squashing. */}
      <nav
        aria-label={t("sectionsLabel")}
        className="bg-background border-line sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-30 -mx-4 -mt-2 border-b px-2 sm:static sm:mx-0 sm:px-0"
      >
        <div className="no-scrollbar flex gap-1 overflow-x-auto overscroll-x-contain">
          {tabs.map((tab) => {
            const isActive = (tab.match as readonly string[]).includes(pathname);
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                ref={isActive ? scrollIntoViewOnMount : undefined}
                className={`relative flex min-h-12 shrink-0 items-center gap-2 px-3 text-sm whitespace-nowrap transition-colors ${
                  isActive ? "text-foreground font-bold" : "text-ink-2 hover:text-foreground font-medium"
                }`}
              >
                <tab.icon className="size-[18px] max-[400px]:hidden" strokeWidth={1.75} />
                {t(`tabs.${tab.key}`)}
                {isActive && <span aria-hidden="true" className="bg-foreground absolute inset-x-2 -bottom-px h-[3px] rounded-t-full" />}
              </Link>
            );
          })}
        </div>
      </nav>

      {children}
    </div>
  );
}
