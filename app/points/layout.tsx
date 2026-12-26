"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, ListOrdered, Plus, ScrollText, Target, Award, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LinkTabs } from "@/components/ui/tabs";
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

      <LinkTabs
        label={t("sectionsLabel")}
        className="max-lg:-mt-2"
        tabs={tabs.map((tab) => ({
          href: tab.href,
          label: t(`tabs.${tab.key}`),
          icon: tab.icon,
          active: tab.match.includes(pathname),
          count: tab.key === "requests" ? waiting : undefined,
          mine: true,
        }))}
      />

      {children}
    </div>
  );
}
