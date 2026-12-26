"use client"

import * as React from "react"
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"

import { FOCUS } from "@/components/ui/styles"
import { cn } from "@/lib/utils"

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-[15px]", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("bg-surface-2/60 border-t font-bold [&>tr]:last:border-b-0", className)}
      {...props}
    />
  )
}

/** What inside a row has a click of its own. */
const OWN_CLICK = "a, button, input, select, textarea, label, [role=button], [role=menuitem], [role=checkbox], [data-own-click]"

/**
 * With `onOpen`, the whole row opens its thing. Buttons and links inside keep
 * their own click, and selecting text in it doesn't open it. The keyboard's way
 * in is the row's `TableRowTitle`.
 */
function TableRow({ className, onOpen, onClick, ...props }: React.ComponentProps<"tr"> & { onOpen?: () => void }) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-line data-[state=selected]:bg-blue-soft border-b transition-colors",
        onOpen && "group/row hover:bg-surface-2 has-[[data-slot=table-row-title]:focus-visible]:bg-surface-2 cursor-pointer",
        className
      )}
      onClick={
        onOpen
          ? (e) => {
              onClick?.(e)
              if (e.defaultPrevented || (e.target as HTMLElement).closest(OWN_CLICK) || window.getSelection()?.toString()) return
              // A window opened from the row is its child in React, not on the page.
              if (!e.currentTarget.contains(e.target as Node)) return
              // So closing what it opens comes back to this row.
              e.currentTarget.querySelector<HTMLElement>("[data-slot=table-row-title]")?.focus({ preventScroll: true })
              onOpen()
            }
          : onClick
      }
      {...props}
    />
  )
}

/** The name of what a clickable row opens: a real button for the keyboard, underlined with its row. */
function TableRowTitle({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="table-row-title"
      className={cn(FOCUS, "cursor-pointer rounded-sm text-start font-bold underline-offset-4 group-hover/row:underline", className)}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn("text-ink-2 h-12 px-4 text-start align-middle text-[13px] font-bold whitespace-nowrap [&:has([role=checkbox])]:pe-0", className)}
      {...props}
    />
  )
}

/** The words of a column that sorts its table, with an arrow for which way. Lit while it is the one sorting. */
function TableSort({ sorted, className, children, ...props }: React.ComponentProps<"button"> & { sorted: false | "asc" | "desc" }) {
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown
  return (
    <button
      type="button"
      data-slot="table-sort"
      className={cn(FOCUS, "hover:bg-surface-2 hover:text-foreground -mx-2 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md px-2 transition-colors", sorted && "text-foreground", className)}
      {...props}
    >
      {children}
      <Icon className={cn("size-3.5", !sorted && "text-ink-3")} aria-hidden="true" />
    </button>
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn("px-4 py-3 align-middle whitespace-nowrap [&:has([role=checkbox])]:pe-0", className)}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("text-muted-foreground mt-4 text-sm", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableSort,
  TableRow,
  TableRowTitle,
  TableCell,
  TableCaption,
}
