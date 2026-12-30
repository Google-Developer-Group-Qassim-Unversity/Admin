"use client";

import { Fragment, cloneElement, useState, type ReactElement, type ReactNode } from "react";
import { Slot } from "radix-ui";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Check, Copy, ExternalLink, KeyRound, Mail, type LucideIcon } from "lucide-react";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FOCUS } from "@/components/ui/styles";
import { Skeleton } from "@/components/ui/skeleton";
import { IconButton } from "@/components/ui/icon-button";
import { useAccess } from "@/hooks/use-access";
import { useMemberDetails } from "@/hooks/use-members";
import { config } from "@/lib/config";
import { useFormatters } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The least a screen knows about a member: enough to name them and look the rest up. */
export interface MemberRef {
  id: number;
  name: string;
}

/**
 * A member's name (or avatar) that opens their details - email, university ID,
 * phone and the rest - in a sheet.
 *
 * The details come from `GET /members/{id}`, which needs `members.view`; for
 * anyone without it this renders `children` as plain content, so nothing looks
 * clickable that would only answer with a 403.
 */
export function MemberDetailsTrigger({
  member,
  children,
  className,
}: {
  member: MemberRef;
  children?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("memberDetails");
  const { can } = useAccess();
  const [open, setOpen] = useState(false);
  // Callers passing their own content underline the name in it with `group-hover/member:underline`.
  const content = children ?? <span className="group-hover/member:underline" dir="auto">{member.name}</span>;

  if (!can("members.view")) {
    return <span className={className}>{children ?? member.name}</span>;
  }
  return (
    <>
      <button
        type="button"
        aria-label={t("open", { name: member.name })}
        aria-haspopup="dialog"
        className={cn(
          "group/member tap-area min-w-0 cursor-pointer rounded-sm text-start underline-offset-4",
          FOCUS,
          className,
        )}
        onClick={(event) => {
          // Rows that are themselves clickable (or labels for a checkbox) must not react too.
          event.stopPropagation();
          setOpen(true);
        }}
      >
        {content}
      </button>
      {open && <MemberDetailsDialog member={member} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The sheet itself, for a row that opens it from anywhere on it. The page stays beside it, to go on to the next person. */
export function MemberDetailsDialog({ member, onClose }: { member: MemberRef; onClose: () => void }) {
  const t = useTranslations("memberDetails");
  const common = useTranslations("common");
  const fmt = useFormatters();
  const { isSuperAdmin } = useAccess();
  const query = useMemberDetails(member.id);
  const details = query.data;
  const gender = details?.gender === "Male" || details?.gender === "Female" ? details.gender : null;

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="gap-0">
        <SheetHeader className="border-line border-b p-4 pe-14 pt-[max(1rem,env(safe-area-inset-top))] sm:p-6 sm:pe-14">
          <div className="flex min-w-0 items-center gap-3.5">
            <MemberAvatar name={details?.name ?? member.name} size="lg" />
            <div className="min-w-0 text-start">
              <SheetTitle className="wrap-anywhere" dir="auto">
                {details?.name ?? member.name}
              </SheetTitle>
              <SheetDescription className="text-ink-2 mt-0.5 text-[15px] font-medium">
                {details
                  ? [details.uni_college, details.uni_level != null ? t("levelNumber", { level: details.uni_level }) : null, details.is_authenticated ? null : t("notSignedUp")]
                      .filter(Boolean)
                      .join(t("comma"))
                  : t("description")}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">

        {query.isPending && (
          <div role="status" aria-label={common("states.loading")} className="space-y-3">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-9" />
            ))}
          </div>
        )}
        {query.error && (
          <div role="alert" className="space-y-3 text-sm">
            <p className="text-red-ink">{t("loadFailed")}</p>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              {common("actions.retry")}
            </Button>
          </div>
        )}
        {details && (
          <>
            <div className="grid auto-cols-fr grid-flow-col gap-2">
              {details.email && (
                <Action icon={Mail} label={t("sendEmail")}>
                  <a href={`mailto:${details.email}`} />
                </Action>
              )}
              <Action icon={ExternalLink} label={t("memberPage")}>
                <a href={`${config.memberAppUrl}/members/${details.id}`} target="_blank" rel="noopener noreferrer" />
              </Action>
              {isSuperAdmin && (
                <Action icon={KeyRound} label={t("permissions")}>
                  <Link href={`/permissions?tab=member&member=${details.id}`} onClick={onClose} />
                </Action>
              )}
            </div>
            <dl className="flex flex-col">
              <Field label={t("email")} value={details.email} copy ltr />
              <Field label={t("universityId")} value={details.uni_id} copy ltr />
              <Field label={t("phone")} value={details.phone_number} copy ltr />
              <Field label={t("gender")} value={gender && common(`fields.${gender === "Male" ? "male" : "female"}`)} />
              <Field label={t("joined")} value={details.created_at && fmt.date(details.created_at)} />
              <Field label={t("memberId")} value={String(details.id)} ltr />
            </dl>
          </>
        )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** One thing to do with this person. `children` is the empty link it becomes. */
function Action({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactElement }) {
  return (
    <Slot.Root className={cn(FOCUS, "bg-surface-2 hover:bg-surface-3 flex min-h-18 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-center text-[14px] font-bold transition-colors")}>
      {cloneElement(
        children,
        undefined,
        <>
          <Icon className="size-5" aria-hidden="true" />
          {label}
        </>,
      )}
    </Slot.Root>
  );
}

function Field({
  label,
  value,
  copy = false,
  ltr = false,
}: {
  label: string;
  value: string | null | undefined;
  copy?: boolean;
  ltr?: boolean;
}) {
  const t = useTranslations("memberDetails");
  const [copied, setCopied] = useState(false);

  async function copyValue() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* Clipboard blocked: the value is on screen to select by hand. */
    }
  }

  return (
    <div className="border-line flex min-h-12 items-center gap-3 border-b py-1.5 last:border-b-0">
      <dt className="text-ink-2 w-28 shrink-0 text-[15px] max-sm:w-24">{label}</dt>
      <dd className="min-w-0 flex-1 text-[15px] font-bold">
        {value ? (
          <span className={cn("wrap-anywhere", ltr && "tabular")} dir={ltr ? "ltr" : "auto"}>
            {/* An address that has to break breaks at the @, not inside a word. */}
            {value.split("@").map((part, i) => (i ? <Fragment key={i}><wbr />@{part}</Fragment> : part))}
          </span>
        ) : (
          <span className="text-ink-3 font-normal">{t("notProvided")}</span>
        )}
      </dd>
      {copy && value && (
        <IconButton
          label={t(copied ? "copied" : "copy", { field: label })}
          className="text-ink-2"
          onClick={() => void copyValue()}
        >
          {copied ? <Check /> : <Copy />}
        </IconButton>
      )}
    </div>
  );
}
