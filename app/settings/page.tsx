"use client";

import * as React from "react";
import { ExternalLink, FileText, FolderHeart, HardDrive, KeyRound, Link2, RefreshCw, RotateCcw, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { IconTile, type Tone } from "@/components/gdg";
import { LanguageSegmented } from "@/components/language-toggle";
import { Page, PageHeader } from "@/components/page-header";
import { GOOGLE_AUTH_TONE, StatePill } from "@/components/status-badge";
import { ThemeSegmented } from "@/components/theme-toggle";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { IconButton } from "@/components/ui/icon-button";
import { Card } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { useResetLeaderboardCache } from "@/hooks/use-cache";
import { useProjectGallerySwitch, useSetProjectGallery } from "@/hooks/use-project-gallery";
import { useNow } from "@/hooks/use-now";
import { useDriveStorageQuota } from "@/hooks/use-event";
import { useSemesters } from "@/hooks/use-semesters";
import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { isolate, useFormatters } from "@/lib/format";
import { cn, formatBytes } from "@/lib/utils";

/** One setting as a row: its icon, how it stands, and the action. */
function SettingRow({ icon, tone = "neutral", title, hint, children }: { icon: LucideIcon; tone?: Tone; title: string; hint: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <IconTile tone={tone} icon={icon} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-[17px] leading-snug font-bold">{title}</p>
        <div className="text-ink-2 mt-0.5 max-w-[65ch] text-[15px] leading-relaxed [overflow-wrap:anywhere]">{hint}</div>
      </div>
      {children ? <div className="flex shrink-0 items-center gap-2 max-sm:w-full max-sm:*:flex-1">{children}</div> : null}
    </li>
  );
}

function TemplateFormRow() {
  const t = useTranslations("settingsPage");
  const { data, isLoading, error } = useQuery({
    queryKey: ["settings", "template-form"],
    queryFn: async () => {
      const res = await fetch("/api/settings/template-form");
      if (!res.ok) throw new Error("Failed to load template form link");
      return res.json() as Promise<{ url: string }>;
    },
  });

  return (
    <SettingRow
      icon={FileText}
      title={t("templateFormTitle")}
      hint={error ? <span className="text-red-ink">{t("templateFormLoadFailed")}</span> : t("templateFormDescription")}
    >
      {data?.url ? (
        <Button asChild variant="outline">
          <a href={data.url} target="_blank" rel="noopener noreferrer">
            {t("openTemplateForm")}
            <ExternalLink className="h-4 w-4" />
          </a>
        </Button>
      ) : (
        <Button loading={isLoading} variant="outline" disabled>
          {t("openTemplateForm")}
        </Button>
      )}
    </SettingRow>
  );
}

function DriveStorageRow() {
  const t = useTranslations("settingsPage");
  const { data, isLoading, error } = useDriveStorageQuota();

  const { usage, limit, usage_percentage: percentage } = data ?? {};
  const known = data?.configured && !error && usage != null;
  const nearlyFull = known && percentage != null && percentage >= 80;

  return (
    <SettingRow
      icon={HardDrive}
      tone={nearlyFull ? "yellow" : "neutral"}
      title={t("driveStorageTitle")}
      hint={
        isLoading ? (
          "..."
        ) : !known ? (
          t("driveStorageUnconfigured")
        ) : (
          <>
            {limit != null
              ? t("driveStorageUsage", { used: isolate(formatBytes(usage)), limit: isolate(formatBytes(limit)) })
              : t("driveStorageUnlimited", { used: isolate(formatBytes(usage)) })}{" "}
            {nearlyFull ? t("driveStorageHint") : null}
            {percentage != null ? (
              <span aria-hidden="true" className="bg-rail mt-2 block h-2 w-full max-w-72 overflow-hidden rounded-full">
                <span className={cn("block h-full rounded-full", nearlyFull ? "bg-yellow" : "bg-blue")} style={{ width: `${Math.min(100, percentage)}%` }} />
              </span>
            ) : null}
          </>
        )
      }
    />
  );
}

function GoogleFormsConnectionRow() {
  const t = useTranslations("settingsPage");
  const api = useApi();
  const fmt = useFormatters();
  const queryClient = useQueryClient();

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["settings", "google-forms-auth"],
    queryFn: () => api.forms.googleAuthStatus(),
    staleTime: 30_000,
  });

  const recheck = useMutation({
    mutationFn: () => api.forms.googleAuthStatus(true),
    onSuccess: (status) => {
      queryClient.setQueryData(["settings", "google-forms-auth"], status);
    },
    onError: (err) => {
      toast.error(errorMessage(err, t("googleFormsAuthLoadFailed")));
    },
  });

  const startAuth = useMutation({
    mutationFn: () => api.forms.startGoogleAuth(),
    onSuccess: ({ authorization_url }) => {
      window.location.assign(authorization_url);
    },
    onError: (err) => {
      toast.error(errorMessage(err, t("googleFormsAuthStartFailed")));
    },
  });

  const stateKey: "connected" | "unreachable" | "expired" = data?.valid
    ? "connected"
    : data?.reason === "unreachable"
      ? "unreachable"
      : "expired";

  const statusLabel =
    stateKey === "connected"
      ? t("googleFormsAuthConnected")
      : stateKey === "unreachable"
        ? t("googleFormsAuthUnreachable")
        : t("googleFormsAuthExpired");

  const unavailableHint =
    data && !data.can_reconnect
      ? t("googleFormsAuthUnavailable")
      : null;

  const connectedMeta =
    data?.connected_at && data.connected_by_name
      ? t("googleFormsAuthConnectedMeta", {
          date: fmt.dateTime(data.connected_at),
          name: isolate(data.connected_by_name),
        })
      : data?.connected_at
        ? t("googleFormsAuthConnectedAt", { date: fmt.dateTime(data.connected_at) })
        : null;

  return (
    <SettingRow
      icon={Link2}
      tone={!data || stateKey === "unreachable" ? "neutral" : data.valid ? "green" : "red"}
      title={t("googleFormsAuthTitle")}
      hint={
        <span className="flex flex-col gap-1.5">
          {error ? (
            <span className="text-red-ink">{t("googleFormsAuthLoadFailed")}</span>
          ) : data ? (
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <StatePill tone={GOOGLE_AUTH_TONE[stateKey]}>{statusLabel}</StatePill>
              {data.account_email ? (
                <span>
                  {t(data.valid ? "googleFormsAuthConnectedAs" : "googleFormsAuthLastConnectedAs", {
                    email: isolate(data.account_email),
                  })}
                </span>
              ) : null}
              {connectedMeta ? <span className="text-ink-3">{connectedMeta}</span> : null}
            </span>
          ) : null}
          {data && !data.valid && data.reason !== "unreachable" ? (
            <span className="text-red-ink">{t("googleFormsAuthExpiredHint")}</span>
          ) : null}
          {unavailableHint ? <span className="text-ink-3">{unavailableHint}</span> : null}
        </span>
      }
    >
      <>
        <IconButton
          label={t("googleFormsAuthRecheck")}
          variant="outline"
          onClick={() => recheck.mutate()}
          disabled={isLoading || isFetching || recheck.isPending || startAuth.isPending}
          className="max-sm:flex-none!"
        >
          <RefreshCw className={`h-4 w-4 ${recheck.isPending || isFetching ? "animate-spin motion-reduce:animate-none" : ""}`} />
        </IconButton>
        <Button
          loading={startAuth.isPending}
          type="button"
          variant={data?.valid ? "outline" : "default"}
          onClick={() => startAuth.mutate()}
          disabled={isLoading || !data?.can_reconnect || startAuth.isPending}
        >
          {startAuth.isPending ? t("googleFormsAuthConnecting") : (data?.valid ? (
            t("googleFormsAuthReconnectButton")
          ) : (
            t("googleFormsAuthConnectButton")
          ))}
        </Button>
      </>
    </SettingRow>
  );
}

/** The switch for the account expiry reminder. Turning it on emails members, so it says how many first. */
function ExpiryReminderRow() {
  const t = useTranslations("settingsPage");
  const tc = useTranslations("common.actions");
  const api = useApi();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = React.useState(false);

  const queryKey = ["settings", "expiry-reminder"];
  const { data, isPending, error } = useQuery({ queryKey, queryFn: () => api.expiryReminder.get(), staleTime: 30_000 });
  const change = useMutation({
    mutationFn: (enabled: boolean) => api.expiryReminder.set(enabled),
    onSuccess: (state) => {
      queryClient.setQueryData(queryKey, state);
      toast.success(t(state.enabled ? "expiryReminderOn" : "expiryReminderOff"));
    },
    onError: (err) => toast.error(errorMessage(err, t("expiryReminderFailed"))),
  });

  const reach = data?.reach == null ? t("expiryReminderReachUnknown") : t("expiryReminderReach", { count: data.reach });

  return (
    <SettingRow
      icon={KeyRound}
      tone={data?.enabled ? "green" : "neutral"}
      title={t("expiryReminderTitle")}
      hint={
        <>
          {t("expiryReminderHint")}{" "}
          {error ? (
            <span className="text-red-ink">{t("expiryReminderLoadFailed")}</span>
          ) : isPending ? (
            "..."
          ) : (
            <b className="text-ink">{reach}</b>
          )}
        </>
      }
    >
      <Switch
        aria-label={t("expiryReminderTitle")}
        checked={data?.enabled ?? false}
        disabled={!data || change.isPending}
        onCheckedChange={(checked) => (checked ? setConfirming(true) : change.mutate(false))}
        className="max-sm:flex-none!"
      />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("expiryReminderConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {reach} {t("expiryReminderConfirmText")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => change.mutate(true)}>{t("expiryReminderConfirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingRow>
  );
}

/** The switch for the project gallery. Off takes every mention of projects out of this app and the website. */
function ProjectGalleryRow() {
  const t = useTranslations("settingsPage");
  const { data, error } = useProjectGallerySwitch();
  const change = useSetProjectGallery();

  const onChange = (enabled: boolean) =>
    change.mutate(enabled, {
      onSuccess: (state) => toast.success(t(state.enabled ? "projectGalleryOn" : "projectGalleryOff")),
      onError: (err) => toast.error(errorMessage(err, t("projectGalleryFailed"))),
    });

  return (
    <SettingRow
      icon={FolderHeart}
      tone={data?.enabled ? "green" : "neutral"}
      title={t("projectGalleryTitle")}
      hint={error ? <span className="text-red-ink">{t("projectGalleryLoadFailed")}</span> : t("projectGalleryHint")}
    >
      <Switch
        aria-label={t("projectGalleryTitle")}
        checked={data?.enabled ?? false}
        disabled={!data || change.isPending}
        onCheckedChange={onChange}
        className="max-sm:flex-none!"
      />
    </SettingRow>
  );
}

/** Where the semester is now: its name, its dates and how long is left. */
function SemesterCard() {
  const t = useTranslations("settingsPage");
  const fmt = useFormatters();
  const { can } = useAccess();
  const semesters = useSemesters();
  const now = useNow();
  const current = semesters.data?.find((semester) => semester.is_current);

  if (semesters.isPending) return <Skeleton className="h-28 rounded-4xl" />;
  if (!current && !can("semesters.manage")) return null;

  const date = (value: string) => fmt.custom(`${value}T12:00:00`, { day: "numeric", month: "long" });
  const days = current ? Math.ceil((Date.parse(`${current.end_date}T23:59:59+03:00`) - now) / 86_400_000) : 0;

  return (
    <Card lit aria-labelledby="semester" className="flex flex-wrap items-center gap-x-6 gap-y-4 p-5 sm:p-7">
      <div className="min-w-0 flex-1 basis-60">
        <h2 id="semester" className="text-[26px] leading-tight font-black text-balance sm:text-[30px]">
          {current ? <bdi>{current.name}</bdi> : t("noSemester")}
        </h2>
        {current ? (
          <p className="text-ink-2 mt-1 text-[16px] font-medium">
            {t("semesterDates", { start: date(current.start_date), end: date(current.end_date) })}{" "}
            {days > 13 ? t("weeksLeft", { count: Math.floor(days / 7) }) : days > 0 ? t("daysLeft", { count: days }) : t("semesterOver")}
          </p>
        ) : null}
      </div>
      {can("semesters.manage") ? (
        <Button asChild variant="outline" className="max-sm:w-full">
          <Link href="/settings/semesters">{t("manageSemesters")}</Link>
        </Button>
      ) : null}
    </Card>
  );
}

export default function SettingsPage() {
  const t = useTranslations("settingsPage");
  const tTheme = useTranslations("theme");
  const tCommon = useTranslations("common");
  const resetCache = useResetLeaderboardCache();
  const { can } = useAccess();

  const handleResetCache = async () => {
    try {
      await resetCache.mutateAsync();
      toast.success(t("resetSuccess"));
    } catch (error) {
      toast.error(errorMessage(error, t("resetFailed")));
    }
  };

  return (
    <Page>
      <PageHeader title={t("title")} />
      <SemesterCard />

      <Card as="ul" className="divide-line flex flex-col divide-y py-1!">
        {can("forms.admin") ? <GoogleFormsConnectionRow /> : null}
        <DriveStorageRow />
        {can("settings.template_form") ? <TemplateFormRow /> : null}
        {can("settings.expiry_reminder") ? <ExpiryReminderRow /> : null}
        {can("settings.project_gallery") ? <ProjectGalleryRow /> : null}
        {can("cache.reset") ? (
          <SettingRow icon={RotateCcw} title={t("cacheTitle")} hint={t("cacheHint")}>
            <Button loading={resetCache.isPending} onClick={handleResetCache} disabled={resetCache.isPending} variant="outline">

              {t("resetCacheButton")}
            </Button>
          </SettingRow>
        ) : null}
      </Card>

      <Card as="ul" className="divide-line flex flex-col divide-y py-1!">
        {[
          { key: "theme", label: tTheme("label"), control: <ThemeSegmented /> },
          { key: "language", label: tCommon("language"), control: <LanguageSegmented /> },
        ].map((row) => (
          <li key={row.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
            <span className="text-[17px] font-bold">{row.label}</span>
            <div className="w-full sm:w-[400px]">{row.control}</div>
          </li>
        ))}
      </Card>
    </Page>
  );
}
