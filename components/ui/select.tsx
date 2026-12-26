"use client"

import * as React from "react"
import { Select as SelectPrimitive } from "radix-ui"

import { FLOAT, FLOAT_ITEM, PICKER, PICKER_ARROW } from "@/components/ui/styles"
import { cn } from "@/lib/utils"
import { ChevronDownIcon, CheckIcon, ChevronUpIcon, LoaderCircle } from "lucide-react"

/**
 * One choice out of a known list. Under about five short choices that fit the
 * line, use a `Toggle`; past about ten, or when people will type what they
 * want, a `Combobox`. Both look like this one.
 */

function Select({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />
}

function SelectGroup({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn("scroll-my-1", className)}
      {...props}
    />
  )
}

function SelectValue({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />
}

function SelectTrigger({
  className,
  size = "default",
  label,
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: "sm" | "default"
  /** What the choice is about, said before it: a filter that only shows "الكل" says nothing. */
  label?: string
  /** Its list is still on the way. */
  loading?: boolean
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(
        PICKER,
        "w-fit whitespace-nowrap data-placeholder:text-ink-3 data-placeholder:font-normal",
        "h-11 data-[size=sm]:h-9 data-[size=sm]:rounded-md data-[size=sm]:text-[14px] pointer-coarse:data-[size=sm]:h-11",
        "*:data-[slot=select-value]:block *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:flex-1 *:data-[slot=select-value]:truncate",
        // Options are often content ("Fall 2026" on an Arabic page): each reads in its own direction, and still starts where the page does.
        "*:data-[slot=select-value]:cut-name",
        className
      )}
      {...props}
    >
      {label ? <span className="text-ink-3 shrink-0 font-normal">{label}</span> : null}
      {children}
      {loading ? (
        <LoaderCircle className="text-ink-3 size-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        <SelectPrimitive.Icon asChild>
          <ChevronDownIcon className={PICKER_ARROW} />
        </SelectPrimitive.Icon>
      )}
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  align = "start",
  sideOffset = 6,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.Content>, "position">) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position="popper"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          FLOAT,
          // At least as wide as its field, never wider than reads well: a long name wraps instead of being cut.
          "max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-[max(9rem,var(--radix-select-trigger-width))] max-w-[max(22rem,var(--radix-select-trigger-width))] origin-(--radix-select-content-transform-origin) overflow-hidden",
          className
        )}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport className="flex scroll-py-1.5 flex-col gap-0.5 p-1.5">{children}</SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn("text-ink-3 px-3 pt-2 pb-1 text-[13px] font-bold", className)}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  hint,
  icon,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item> & {
  /** A quieter line under the choice, only in the list. */
  hint?: React.ReactNode
  /** Before the choice, only in the list. */
  icon?: React.ReactNode
}) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        FLOAT_ITEM,
        "data-highlighted:bg-surface-2 data-[state=checked]:bg-blue-soft/70 data-[state=checked]:data-highlighted:bg-blue-soft data-[state=checked]:font-bold",
        "data-disabled:pointer-events-none data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {icon}
      <span className="flex min-w-0 flex-1 flex-col *:cut-name">
        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
        {hint ? <span className="text-ink-2 text-[13px] font-normal">{hint}</span> : null}
      </span>
      {/* Its place is always kept, so the words don't move when the choice does. */}
      <span className="grid size-4 shrink-0 place-items-center">
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="text-blue" strokeWidth={3} />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("bg-line pointer-events-none mx-1.5 my-1 h-px", className)}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn("text-ink-3 flex h-7 cursor-default items-center justify-center [&_svg]:size-4", className)}
      {...props}
    >
      <ChevronUpIcon
      />
    </SelectPrimitive.ScrollUpButton>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn("text-ink-3 flex h-7 cursor-default items-center justify-center [&_svg]:size-4", className)}
      {...props}
    >
      <ChevronDownIcon
      />
    </SelectPrimitive.ScrollDownButton>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
