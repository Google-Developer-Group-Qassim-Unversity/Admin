"use client";

import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { GrantsPanel } from "@/components/permissions/grants-panel";
import { LeadersPanel } from "@/components/permissions/leaders-panel";
import { MemberAccessPanel } from "@/components/permissions/member-access-panel";
import { SuperAdminsPanel } from "@/components/permissions/super-admins-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/hooks/use-access";

type Tab = "grants" | "leaders" | "member" | "super-admins";

const TAB_LABEL = { grants: "grants", leaders: "leaders", member: "member", "super-admins": "superAdmins" } as const;

/**
 * Who can do what. Leaders and VPs grant their members; super admins also set
 * what leaders and VPs get (shared, plus each department's extras), look up
 * any member's access, and keep the super-admin list.
 *
 * The tab and the looked-up member live in the URL (`?tab=member&member=12`),
 * so the member card can link straight to someone's access.
 */
export default function PermissionsPage() {
  const t = useTranslations("permissions");
  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[1400px] flex-col gap-6">
      <PageHeader title={t("title")} />
      {/* useSearchParams needs a Suspense boundary for the static build. */}
      <Suspense fallback={<Skeleton className="h-60 w-full" />}>
        <PermissionsTabs />
      </Suspense>
    </div>
  );
}

function PermissionsTabs() {
  const t = useTranslations("permissions");
  const { can, isSuperAdmin } = useAccess();
  const manage = can("permissions.manage");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const tabs: Tab[] = ["grants", ...(manage ? ["leaders" as const] : []), ...(isSuperAdmin ? (["member", "super-admins"] as const) : [])];
  const requested = params.get("tab");
  const tab = tabs.find((value) => value === requested) ?? "grants";
  const memberParam = Number(params.get("member"));
  const memberId = Number.isInteger(memberParam) && memberParam > 0 ? memberParam : null;

  const navigate = (next: { tab?: string; member?: number | null }) => {
    const query = new URLSearchParams(params.toString());
    if (next.tab !== undefined) query.set("tab", next.tab);
    if (next.member !== undefined) {
      if (next.member === null) query.delete("member");
      else query.set("member", String(next.member));
    }
    router.replace(`${pathname}?${query.toString()}`, { scroll: false });
  };

  return (
    <>
      <Tabs value={tab} onValueChange={(value) => navigate({ tab: value })}>
        <TabsList aria-label={t("title")}>
          {tabs.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`tabs.${TAB_LABEL[value]}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={tab} className="flex flex-col gap-6">
      {tab === "leaders" ? (
        <LeadersPanel />
      ) : tab === "member" ? (
        <MemberAccessPanel memberId={memberId} onMemberChange={(member) => navigate({ tab: "member", member })} />
      ) : tab === "super-admins" ? (
        <SuperAdminsPanel />
      ) : (
        <GrantsPanel />
      )}
        </TabsContent>
      </Tabs>
    </>
  );
}
