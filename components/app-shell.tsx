"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BookOpen,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  KeyRound,
  House,
  ListOrdered,
  Mail,
  Menu,
  Network,
  Search,
  Settings,
  Route,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

import { AuthButton } from "@/components/auth-button";
import { GdgLogo } from "@/components/brand-mark";
import { IdentityBadge } from "@/components/identity-badge";
import { Count } from "@/components/gdg";
import { TitleSlotContext } from "@/components/page-title";
import { CommandPalette } from "@/components/command-palette";
import { LanguageSegmented, LanguageToggle } from "@/components/language-toggle";
import { NotificationBell } from "@/components/pipeline/notification-bell";
import { ThemeSegmented, ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { AccessDenied } from "@/components/ui/access-denied";
import { useAccess } from "@/hooks/use-access";
import { waitingOnYou } from "@/components/dashboard/your-turn";
import { usePipelineRole } from "@/components/pipeline/roles";
import { cn } from "@/lib/utils";
import { useInbox, usePipelineMe, useRequestSlice } from "@/hooks/use-pipeline";

/** Routes that render bare - the QR projector screen, the no-access page and sign-in. */
const MINIMAL_ROUTES = ["/qr-display", "/access-denied", "/sign-in"];

type NavItem = {
  href: string;
  key: string;
  icon: LucideIcon;
  /** Reached from a tab on another page, so the menus leave it out. Search still finds it. */
  tabOf?: string;
};
type NavGroup = { key: string; items: NavItem[] };

/**
 * Grouped by what an admin is trying to do, not by which table the data lives
 * in. "Dashboard" and "Events" are the same job; "Members" and "Admins" are
 * both people; points and email are both outbound.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    key: "operate",
    items: [
      { href: "/", key: "home", icon: House },
      { href: "/pipeline", key: "pipeline", icon: Route },
      { href: "/events", key: "events", icon: CalendarDays },
    ],
  },
  {
    key: "people",
    items: [
      { href: "/manage-members", key: "members", icon: Users },
      { href: "/club-structure", key: "clubStructure", icon: Network },
      { href: "/permissions", key: "permissions", icon: KeyRound },
    ],
  },
  {
    key: "engage",
    items: [
      { href: "/points", key: "points", icon: Trophy },
      { href: "/points/manage", key: "managePoints", icon: ListOrdered, tabOf: "/points" },
      { href: "/manage-emails", key: "emails", icon: Mail },
      { href: "/magazines", key: "magazines", icon: BookOpen },
    ],
  },
  {
    key: "system",
    items: [{ href: "/settings", key: "settings", icon: Settings }],
  },
];

/** The nav, less what the signed-in person cannot open (nothing, until their access has loaded). */
export function useNavGroups(): NavGroup[] {
  const { canOpen, access } = useAccess();
  return React.useMemo(
    () =>
      NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => canOpen(i.href)) })).filter(
        (g) => g.items.length > 0,
      ),
    // canOpen changes identity every render; access is what it reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [access],
  );
}

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items).filter((i) => !i.tabOf);

/** "/" only matches itself; every other entry owns its subtree, with the most specific nav href winning. */
function matchesHref(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function activeNavItem(pathname: string): NavItem | undefined {
  let best: NavItem | undefined;
  for (const item of ALL_NAV_ITEMS) {
    if (matchesHref(pathname, item.href) && (!best || item.href.length > best.href.length)) {
      best = item;
    }
  }
  return best;
}

function NavLinks() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const groups = useNavGroups();
  const waiting = useWaitingOnYou();
  const activeHref = activeNavItem(pathname)?.href;

  return (
    <div className="flex flex-col gap-3">
      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-px">
          <span className="text-ink-3 px-3 pb-1 text-[13px] leading-[18px] font-medium">{t(`groups.${group.key}`)}</span>
          {group.items.filter((item) => !item.tabOf).map((item) => {
            const Icon = item.icon;
            const active = item.href === activeHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                aria-current={active ? "page" : undefined}
                className={cn(
                  "hover:bg-surface-2 hover:text-foreground focus-visible:outline-ring flex min-h-11 items-center gap-2 rounded-[14px] px-1.5 text-[15px] transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-2",
                  active ? "bg-surface-2 text-foreground font-extrabold" : "text-ink-2 font-bold",
                )}
              >
                <span className={cn("grid h-[30px] w-11 shrink-0 place-items-center rounded-full", active ? "text-pill-ink [background:var(--pill)]" : "text-ink-3")}>
                  <Icon className="size-[19px]" strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1 truncate">{t(item.key)}</span>
                {item.href === "/pipeline" && waiting > 0 ? <Count tone="yellow" className="me-1.5">{waiting}</Count> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * How much in the pipeline is waiting on the signed-in person: their own
 * teams' open tasks and their own department's requests that need them. A
 * super admin's count stays theirs too: other teams' queues are not their
 * chores. Zero (and no request) for anyone without pipeline access.
 */
function useWaitingOnYou() {
  const { canOpen, access } = useAccess();
  const allowed = Boolean(access) && canOpen("/pipeline");
  const me = usePipelineMe({ enabled: allowed });
  const role = usePipelineRole(me.data);
  const inbox = useInbox(allowed && role.ownTeams.length > 0);
  const departmentIds = [...role.ownDepartmentIds].sort((a, b) => a - b);
  const department = useRequestSlice(
    { departmentIds, state: "active", pageSize: 100 },
    { enabled: allowed && departmentIds.length > 0 },
  );
  if (!allowed) return 0;
  const teamTasks = new Set(
    (inbox.data ?? []).filter((item) => item.status === "open" && role.ownsTeam(item.team)).map((item) => item.request.id),
  );
  const departmentTasks = waitingOnYou(department.data?.items ?? []).filter((w) => !teamTasks.has(w.request.id));
  return teamTasks.size + departmentTasks.length;
}

/** What starts every event: the booking calendar, in booking mode. */
const BOOK_HREF = "/pipeline?book=1";

function BrandBlock({ size = "md" }: { size?: "md" | "lg" }) {
  const t = useTranslations("nav");
  return (
    <div className="flex min-w-0 items-center gap-3">
      <GdgLogo height={size === "lg" ? 26 : 22} priority />
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-lg leading-[22px] font-extrabold">{t("brand")}</span>
        <span className="text-ink-3 truncate text-[13px] leading-4 font-medium">{t("consoleLabel")}</span>
      </div>
    </div>
  );
}

function Sidebar() {
  const t = useTranslations("nav");
  const tb = useTranslations("pipeline.book");
  const { canOpen, access } = useAccess();
  const canBook = Boolean(access) && canOpen("/pipeline");

  return (
    <aside className="bg-sidebar border-line sticky top-4 z-[41] ms-4 my-4 hidden h-[calc(100svh-2rem)] w-[248px] shrink-0 flex-col gap-4 self-start rounded-4xl border p-3 pt-5 shadow-[var(--e2)] lg:flex">
      <div className="px-2">
        <BrandBlock size="lg" />
      </div>
      <nav aria-label={t("menu")} className="no-scrollbar mt-2 flex-1 overflow-y-auto">
        <NavLinks />
      </nav>
      {canBook ? (
        <Button asChild variant="outline" size="lg" className="w-full">
          <Link href={BOOK_HREF} prefetch>
            <CalendarPlus />
            {tb("start")}
          </Link>
        </Button>
      ) : null}
    </aside>
  );
}

/**
 * Phones and tablets: a floating bar in thumb reach. Home, the pipeline, Book
 * and events; everything else, plus theme and language, lives in "More". It
 * steps aside while a page shows its own action bar (`data-action-bar`).
 */
const MOBILE_PRIORITY = ["/", "/pipeline", "/events", "/manage-members", "/points", "/club-structure", "/manage-emails"];

function useMobileNav(slots: number) {
  const allowed = useNavGroups().flatMap((g) => g.items).filter((i) => !i.tabOf);
  const primary = MOBILE_PRIORITY.map((href) => allowed.find((i) => i.href === href))
    .filter((i): i is NavItem => Boolean(i))
    .slice(0, slots);
  const overflow = allowed.filter((i) => !primary.includes(i));
  return { primary, overflow };
}

function TabLink({ icon: Icon, label, active, count = 0 }: { icon: LucideIcon; label: string; active: boolean; count?: number }) {
  return (
    <>
      <span className={cn("relative grid h-[30px] w-11 place-items-center rounded-full transition-colors", active ? "text-pill-ink [background:var(--pill)]" : "text-ink-3")}>
        <Icon className="size-5" strokeWidth={2.1} />
        {count > 0 ? (
          <Count tone="yellow" className="ring-card absolute -top-1 -end-0.5 h-[18px] min-w-[18px] px-1 ring-2">
            {count}
          </Count>
        ) : null}
      </span>
      <span className={cn("max-w-full truncate px-0.5 text-xs leading-4 font-bold", active ? "text-foreground" : "text-ink-3")}>{label}</span>
    </>
  );
}

const TAB_CLASS =
  "flex h-full min-w-0 flex-col items-center justify-center gap-[3px] rounded-2xl outline-none select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring active:opacity-70";

function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = React.useState(false);
  const { canOpen, access } = useAccess();
  const canBook = Boolean(access) && canOpen("/pipeline");
  // With Book in the middle there is room for three destinations and More.
  const { primary, overflow } = useMobileNav(canBook ? 3 : 4);
  const activeHref = activeNavItem(pathname)?.href;
  const overflowActive = overflow.some((item) => item.href === activeHref);
  const waiting = useWaitingOnYou();
  const tabs = primary.map((item) => {
    const active = item.href === activeHref;
    const count = item.href === "/pipeline" ? waiting : 0;
    const label = item.key === "pipeline" ? t("pipelineShort") : t(item.key);
    return (
      <li key={item.href} className="min-w-0">
        <Link
          href={item.href}
          prefetch
          aria-current={active ? "page" : undefined}
          aria-label={count ? `${label}, ${t("waitingCount", { count })}` : undefined}
          className={TAB_CLASS}
        >
          <TabLink icon={item.icon} label={label} active={active} count={count} />
        </Link>
      </li>
    );
  });

  return (
    <nav
      aria-label={t("menu")}
      data-tab-bar=""
      className="bg-card border-line fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-4xl border px-1.5 shadow-[var(--shadow-float)] lg:hidden"
    >
      <ul className="grid h-[70px] auto-cols-fr grid-flow-col">
        {canBook ? (
          <>
            {tabs.slice(0, 2)}
            <li className="min-w-0">
              <Link href={BOOK_HREF} prefetch className={TAB_CLASS}>
                <TabLink icon={CalendarPlus} label={t("bookShort")} active={false} />
              </Link>
            </li>
            {tabs.slice(2)}
          </>
        ) : (
          tabs
        )}
        <li className="min-w-0">
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger asChild>
              <button type="button" className={`${TAB_CLASS} w-full`}>
                <TabLink icon={Menu} label={t("more")} active={overflowActive || moreOpen} />
              </button>
            </SheetTrigger>
            <MoreSheet items={overflow} onNavigate={() => setMoreOpen(false)} />
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}

function MoreSheet({ items, onNavigate }: { items: NavItem[]; onNavigate: () => void }) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const activeHref = activeNavItem(pathname)?.href;

  return (
    <SheetContent
      side="bottom"
      closeLabel={tc("actions.close")}
      className="max-h-[88dvh] gap-0 overflow-y-auto rounded-t-4xl border-t-0 p-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      <SheetHeader className="px-5 pt-3 pb-4">
        <SheetTitle>
          <BrandBlock />
        </SheetTitle>
        <SheetDescription className="sr-only">{t("more")}</SheetDescription>
      </SheetHeader>

      {items.length > 0 ? (
        <ul className="mx-3 flex flex-col">
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.href === activeHref;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "active:bg-surface-2 flex min-h-13 items-center gap-2 rounded-2xl px-1.5 text-[15px] transition-colors",
                    active ? "bg-surface-2 text-foreground font-extrabold" : "text-ink-2 font-bold",
                  )}
                >
                  <span className={cn("grid h-[30px] w-11 shrink-0 place-items-center rounded-full", active ? "text-pill-ink [background:var(--pill)]" : "text-ink-3")}>
                    <Icon className="size-[19px]" strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">{t(item.key)}</span>
                  <ChevronRight className="text-ink-3 size-[18px] rtl:-scale-x-100" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="mt-5 flex flex-col gap-4 px-4">
        <div className="flex flex-col gap-2">
          <span className="text-ink-3 px-1 text-[13px] font-medium">{t("appearance")}</span>
          <ThemeSegmented />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-ink-3 px-1 text-[13px] font-medium">{tc("language")}</span>
          <LanguageSegmented />
        </div>
      </div>
    </SheetContent>
  );
}

function Topbar({ onOpenSearch, titleRef }: { onOpenSearch: () => void; titleRef: React.Ref<HTMLDivElement> }) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  const current = activeNavItem(pathname);

  return (
    <header className="bg-background sticky top-0 z-40 shrink-0 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-15 w-full max-w-[1480px] items-center gap-1 ps-4 pe-2 sm:px-6 lg:h-20 lg:ps-7 lg:pe-7">
        <Link href="/" className="-ms-1 flex shrink-0 rounded-lg p-1 lg:hidden" aria-label={t("brand")}>
          <GdgLogo height={24} priority />
        </Link>

        {/* Filled by the page's `PageTitle`. Until then, the section's name. */}
        <div ref={titleRef} className="peer min-w-0 flex-1 empty:hidden max-lg:hidden" />
        <span className="min-w-0 flex-1 truncate text-[25px] font-extrabold peer-[:not(:empty)]:hidden max-lg:hidden">
          {current ? t(current.key) : t("brand")}
        </span>
        <span className="flex-1 lg:hidden" aria-hidden="true" />

        <button
          type="button"
          onClick={onOpenSearch}
          className="bg-surface-2 text-ink-3 hover:bg-surface-3 focus-visible:outline-ring me-1.5 hidden h-10 w-52 shrink-0 items-center gap-2 rounded-lg px-3.5 text-start text-[15px] font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 xl:flex"
        >
          <Search className="size-[17px] shrink-0" />
          <span className="flex-1 truncate">{t("searchShort")}</span>
          <kbd dir="ltr" className="font-sans text-xs font-medium">
            ⌘K
          </kbd>
          <span className="sr-only">{t("searchPlaceholder")}</span>
        </button>

        {/* Until the bar is wide enough, search is a button so the title keeps its room. */}
        <Button variant="ghost" size="icon" className="xl:hidden" onClick={onOpenSearch}>
          <Search className="size-5" />
          <span className="sr-only">{t("searchPlaceholder")}</span>
        </Button>
        <div className="hidden items-center gap-1 md:flex">
          <LanguageToggle />
          <ThemeToggle />
        </div>
        <NotificationBell />
        <div className="flex size-11 shrink-0 items-center justify-center max-sm:order-1">
          <AuthButton />
        </div>
        <IdentityBadge />
      </div>
    </header>
  );
}

/**
 * Each page's own permission (see `routeNeeds` in lib/access.ts). The
 * middleware only lets staff in; this stops a staff member at a page they
 * cannot use, and the backend refuses the calls anyway.
 */
function PageAccess({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const t = useTranslations("accessDenied");
  const { access, isLoading, canOpen } = useAccess();
  if (isLoading && !access) return null;
  if (!canOpen(pathname)) {
    return <AccessDenied title={t("noPermission.title")} description={t("noPermission.description")} />;
  }
  return <>{children}</>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [titleSlot, setTitleSlot] = React.useState<HTMLDivElement | null>(null);

  const minimal = MINIMAL_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  // Bound before the early return so the hook order never changes between the
  // projector route and the rest of the app.
  React.useEffect(() => {
    if (minimal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [minimal]);

  if (minimal) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onOpenSearch={() => setSearchOpen(true)} titleRef={setTitleSlot} />
          <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pt-1 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-7 lg:pb-12">
            <TitleSlotContext value={titleSlot}>
              <PageAccess pathname={pathname}>{children}</PageAccess>
            </TitleSlotContext>
          </main>
        </div>
      </div>
      <BottomNav />
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
