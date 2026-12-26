"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, ListOrdered, Plus, ScrollText, Target, Award, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Count } from "@/components/gdg";
import { usePointRequests } from "@/hooks/use-point-requests";
import { PageHeader } from "@/components/page-header";
import { useTranslations } from "next-intl";
import { useAccess } from "@/hooks/use-access";
import type { Perm } from "@/lib/access";

type PointsTab = {
  key: "department" | "log" | "requests" | "monthly" | "manage" | "targets";
  href: string;
  icon: typeof ScrollText;
  match: readonly string[];
  perms?: readonly Perm[];
};

const TABS: readonly PointsTab[] = [
  { key: "department", href: "/points", icon: Trophy, match: ["/points", "/points/"] },
  {
    key: "requests",
    href: "/points/requests",
    icon: Inbox,
    match: ["/points/requests"],
    perms: ["points.request", "points.request_review"],
  },
  { key: "log", href: "/points/log", icon: ScrollText, match: ["/points/log"], perms: ["points.custom"] },
  { key: "monthly", href: "/points/monthly", icon: Award, match: ["/points/monthly"] },
  { key: "manage", href: "/points/manage", icon: ListOrdered, match: ["/points/manage"], perms: ["points.catalogue"] },
  // Monthly targets (GDG-59): only for `kpi.targets`, super admins by default.
  { key: "targets", href: "/points/targets", icon: Target, match: ["/points/targets"], perms: ["kpi.targets"] },
];

/** Keeps the open tab in view: the row grows after it first shows, when the web font and the waiting count arrive. */
function keepInView(el: HTMLAnchorElement | null) {
  const row = el?.parentElement;
  if (!el || !row) return;
  // Moves the row only. `scrollIntoView` also scrolls the page, which hid the tabs under the bar at the top.
  const watch = new ResizeObserver(() => {
    const tab = el.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    row.scrollBy({ left: tab.left + tab.width / 2 - (box.left + box.width / 2) });
  });
  for (const tab of row.children) watch.observe(tab);
  return () => watch.disconnect();
}

export default function PointsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = useTranslations("pointsLayout");
  const pathname = usePathname();
  const { access, can } = useAccess();
  const tabs = TABS.filter(
    (tab) => (tab.key !== "department" || access?.departments.length) && (!tab.perms || tab.perms.some((perm) => can(perm))),
  );
  const reviewing = can("points.request_review");
  const waiting = usePointRequests(undefined, reviewing).data?.filter((request) => request.status === "pending").length ?? 0;
  const canGive = can("points.custom");
  const canRequest = can("points.request");
  const onRequests = pathname === "/points/requests";

  // The old create and edit routes only redirect; the header and tabs belong
  // to the list views.
  const isListView = TABS.some((tab) => tab.match.includes(pathname));
  if (!isListView) {
    return <div className="mx-auto w-full lg:mx-0 max-w-[1280px]">{children}</div>;
  }

  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[1280px] flex-col gap-5">
      <PageHeader title={t("title")}>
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
            <Link href="/points/log?give=1" scroll={false}>
              <Plus />
              {t("give")}
            </Link>
          </Button>
        ) : canRequest && pathname !== "/points" ? (
          <Button asChild>
            <Link href="/points/requests?new=1" scroll={false}>
              <Plus />
              {t("request")}
            </Link>
          </Button>
        ) : null}
      </PageHeader>

      {/* Ink-underlined section tabs. On a phone they scroll sideways instead of squashing. */}
      <nav
        aria-label={t("sectionsLabel")}
        className="border-line -mx-4 border-b max-lg:-mt-2 px-2 sm:mx-0 sm:px-0"
      >
        <div className="no-scrollbar flex gap-1 overflow-x-auto overscroll-x-contain">
          {tabs.map((tab) => {
            const isActive = (tab.match as readonly string[]).includes(pathname);
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                ref={isActive ? keepInView : undefined}
                className={`relative flex min-h-12 shrink-0 items-center gap-2 px-3 text-sm whitespace-nowrap transition-colors ${
                  isActive ? "text-foreground font-bold" : "text-ink-2 hover:text-foreground font-medium"
                }`}
              >
                <tab.icon className="size-[18px] max-[400px]:hidden" strokeWidth={1.75} />
                {t(`tabs.${tab.key}`)}
                {tab.key === "requests" && waiting ? <Count tone="yellow">{waiting}</Count> : null}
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
