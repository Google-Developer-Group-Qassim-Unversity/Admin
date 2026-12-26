"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Dialog as DialogPrimitive } from "radix-ui"

import { focusWindow, returnFocus } from "@/lib/focus-window"
import { cn } from "@/lib/utils"
import { IconButton } from "@/components/ui/icon-button"
import { XIcon } from "lucide-react"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn("data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 bg-[var(--scrim)] duration-200 ease-out motion-reduce:animate-none! max-sm:duration-200 fixed inset-0 isolate z-50", className)}
      {...props}
    />
  )
}

/** One question or a short form, over the page. More than a few fields, or something to read beside the page, is a Sheet. */
function DialogContent({
  className,
  children,
  showCloseButton = true,
  closeLabel: closeText,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  closeLabel?: string
}) {
  const t = useTranslations("common.actions")
  const closeLabel = closeText ?? t("close")
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        onOpenAutoFocus={focusWindow}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event)
          returnFocus(event)
        }}
        className={cn(
          // Phones: a bottom sheet pinned to the lower edge, in thumb reach, that
          // scrolls inside itself. sm and up: the centred dialog.
          "bg-card data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 grid sm:max-w-lg rounded-4xl text-sm shadow-[var(--shadow-float)] duration-200 ease-out motion-reduce:animate-none! transition-none fixed top-1/2 left-1/2 z-50 w-full -translate-x-1/2 -translate-y-1/2 outline-none",
          "[--dialog-gap:--spacing(6)] [--dialog-px:--spacing(6)] [--dialog-pt:--spacing(6)] [--dialog-pb:--spacing(6)] [--dialog-max-h:calc(100dvh-2rem)] sm:overflow-y-auto sm:overscroll-contain *:min-w-0 gap-(--dialog-gap) px-(--dialog-px) pt-(--dialog-pt) pb-(--dialog-pb) max-h-(--dialog-max-h)",
          "max-sm:[--dialog-gap:--spacing(5)] max-sm:[--dialog-px:--spacing(5)] max-sm:[--dialog-pt:--spacing(7)] max-sm:[--dialog-pb:max(1.25rem,env(safe-area-inset-bottom))] max-sm:[--dialog-max-h:92dvh]",
          "max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:translate-x-0 max-sm:translate-y-0 max-sm:overflow-y-auto max-sm:overscroll-contain max-sm:rounded-none max-sm:rounded-t-4xl max-sm:duration-200 max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom",
          className
        )}
        {...props}
      >
        <div
          aria-hidden="true"
          data-slot="dialog-handle"
          className="bg-border absolute top-2.5 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full sm:hidden"
        />
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <IconButton label={closeLabel} tip={false} className="text-ink-2 absolute end-3 top-3">
              <XIcon />
            </IconButton>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("gap-2 flex flex-col max-sm:pe-8", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end max-sm:*:data-[slot=button]:w-full",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-[20px] leading-snug font-extrabold text-balance", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-ink-2 *:[a]:hover:text-foreground text-sm *:[a]:underline *:[a]:underline-offset-3", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
