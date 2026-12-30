"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Dialog as SheetPrimitive } from "radix-ui"

import { focusWindow, returnFocus } from "@/lib/focus-window"
import { cn } from "@/lib/utils"
import { IconButton } from "@/components/ui/icon-button"
import { XIcon } from "lucide-react"

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn("data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 bg-[var(--scrim)] duration-200 ease-out motion-reduce:animate-none! fixed inset-0 z-50", className)}
      {...props}
    />
  )
}

/**
 * A second page beside this one: a person, a send, a form with more than a few
 * fields. A question or a short form is a Dialog.
 */
function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  closeLabel: closeText,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  /** From the right in both languages. `bottom` is only for the phone's own menu. */
  side?: "right" | "bottom"
  showCloseButton?: boolean
  closeLabel?: string
}) {
  const t = useTranslations("common.actions")
  const closeLabel = closeText ?? t("close")
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        onOpenAutoFocus={focusWindow}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event)
          returnFocus(event)
        }}
        data-side={side}
        className={cn(
          "transition-none bg-card fixed z-50 flex flex-col gap-4 text-[15px] shadow-[var(--shadow-float)] outline-none duration-250 ease-(--ease) motion-reduce:animate-none!",
          "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=closed]:duration-150",
          "data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-full data-[side=right]:sm:max-w-md data-[side=right]:sm:rounded-l-4xl data-[side=right]:data-[state=open]:slide-in-from-right-16 data-[side=right]:data-[state=closed]:slide-out-to-right-16",
          "data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:data-[state=open]:slide-in-from-bottom-16 data-[side=bottom]:data-[state=closed]:slide-out-to-bottom-16",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close data-slot="sheet-close" asChild>
            <IconButton label={closeLabel} tip={false} className="text-ink-2 absolute end-4 top-4">
              <XIcon />
            </IconButton>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("gap-1.5 p-4 flex flex-col", className)}
      {...props}
    />
  )
}

/** What the sheet does, always in reach under whatever scrolls. The main action comes last. */
function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("border-line bg-card mt-auto flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 max-sm:*:data-[slot=button]:flex-1", className)}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-foreground text-[22px] leading-snug font-extrabold text-balance", className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-ink-2 text-[15px]", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
