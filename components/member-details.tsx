"use client";

import { Fragment, cloneElement, useState, type ReactElement, type ReactNode } from "react";
import { Slot } from "radix-ui";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Check, Copy, ExternalLink, KeyRound, Mail, X, type LucideIcon } from "lucide-react";
import { FloodCard } from "@/components/flood-card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccess } from "@/hooks/use-access";
import { useMemberDetails } from "@/hooks/use-members";
import { config } from "@/lib/config";
import { cn } from "@/lib/utils";

/** The least a screen knows about a member: enough to name them and look the rest up. */
export interface MemberRef {
  id: number;
  name: string;
}

export function memberInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => Array.from(part)[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/**
 * A member's name (or avatar) that opens their details - email, university ID,
 * phone and the rest - in a dialog.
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
          "group/member tap-area min-w-0 cursor-pointer rounded-sm text-start underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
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

function MemberDetailsDialog({ member, onClose }: { member: MemberRef; onClose: () => void }) {
  const t = useTranslations("memberDetails");
  const common = useTranslations("common");
  const format = useFormatter();
  const { isSuperAdmin } = useAccess();
  const query = useMemberDetails(member.id);
  const details = query.data;
  const date = (iso: string | null | undefined) =>
    iso ? format.dateTime(new Date(iso), { dateStyle: "medium" }) : null;
  const gender = details?.gender === "Male" || details?.gender === "Female" ? details.gender : null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <FloodCard as="div" tone="blue" className="-mx-(--dialog-px) -mt-(--dialog-pt) rounded-b-none! px-(--dialog-px) pt-8 pb-6 sm:pt-7">
          <DialogClose asChild>
            <Button variant="ghost" size="icon" className="absolute end-3 top-3">
              <X />
              <span className="sr-only">{common("actions.close")}</span>
            </Button>
          </DialogClose>
          <DialogHeader>
            <div className="flex min-w-0 items-center gap-3.5 pe-8">
              <span aria-hidden="true" className="bg-primary text-primary-foreground grid size-14 shrink-0 place-items-center rounded-full text-[17px] font-black">
                {memberInitials(details?.name ?? member.name)}
              </span>
              <div className="min-w-0 text-start">
                <DialogTitle className="text-[22px] font-black wrap-anywhere" dir="auto">
                  {details?.name ?? member.name}
                </DialogTitle>
                <DialogDescription className="text-ink-2 mt-0.5 text-[15px] font-medium">
                  {details
                    ? [details.uni_college, details.uni_level != null ? t("levelNumber", { level: details.uni_level }) : null, details.is_authenticated ? null : t("notSignedUp")]
                        .filter(Boolean)
                        .join(t("comma"))
                    : t("description")}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </FloodCard>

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
            <dl className="-mb-2 flex flex-col">
              <Field label={t("email")} value={details.email} copy ltr />
              <Field label={t("universityId")} value={details.uni_id} copy ltr />
              <Field label={t("phone")} value={details.phone_number} copy ltr />
              <Field label={t("gender")} value={gender && common(`fields.${gender === "Male" ? "male" : "female"}`)} />
              <Field label={t("joined")} value={date(details.created_at)} />
              <Field label={t("memberId")} value={String(details.id)} ltr />
            </dl>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** One thing to do with this person. `children` is the empty link it becomes. */
function Action({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactElement }) {
  return (
    <Slot.Root className="bg-surface-2 hover:bg-surface-3 focus-visible:outline-ring flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 text-center text-[14px] font-bold outline-none focus-visible:outline-2">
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
        <Button
          variant="ghost"
          size="icon"
          className="text-ink-2 shrink-0"
          aria-label={t(copied ? "copied" : "copy", { field: label })}
          onClick={() => void copyValue()}
        >
          {copied ? <Check /> : <Copy />}
        </Button>
      )}
    </div>
  );
}
