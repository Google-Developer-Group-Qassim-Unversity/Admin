import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { LoaderCircle } from "lucide-react"
import { Slot } from "radix-ui"

import { FOCUS } from "@/components/ui/styles"
import { cn } from "@/lib/utils"

/**
 * `default` is the one main action of an area, `outline` and `ghost` are
 * everything beside it, `destructive` opens a deletion and `danger` confirms
 * it. An icon alone is an `IconButton`, which also says what it does.
 */
const buttonVariants = cva(
  [
    FOCUS,
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg font-bold whitespace-nowrap select-none",
    "transition-[background,color,box-shadow,filter,scale] duration-150 active:brightness-93 active:scale-[.98] motion-reduce:active:scale-100",
    "disabled:pointer-events-none disabled:shadow-none disabled:[background:var(--surface-3)] disabled:text-ink-3",
    // A link can't be disabled, so it says so.
    "aria-disabled:pointer-events-none aria-disabled:opacity-55",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
    "data-loading:[&>svg:not([data-spinner])]:hidden",
  ],
  {
    variants: {
      variant: {
        default: "text-primary-foreground [background:var(--btn)] shadow-[var(--btn-glow)] hover:[background:var(--btn-hover)]",
        outline: "bg-card text-foreground inset-ring-line-strong hover:inset-ring-ink-3 hover:bg-surface-2 aria-expanded:bg-surface-2 aria-expanded:inset-ring-ink-3 inset-ring-1",
        secondary: "bg-surface-3 text-foreground hover:bg-line-strong/70 aria-expanded:bg-line-strong/70",
        ghost: "text-foreground hover:bg-surface-3 aria-expanded:bg-surface-3 disabled:[background:transparent]",
        destructive: "bg-red-soft text-red-ink hover:bg-destructive hover:text-primary-foreground",
        link: "text-blue-ink underline-offset-4 hover:underline disabled:[background:transparent]",
        danger: "bg-destructive text-primary-foreground hover:bg-red-ink",
      },
      size: {
        default: "h-11 gap-2 px-5 text-[15px]",
        sm: "h-9 gap-1.5 rounded-md px-3.5 text-[14px] pointer-coarse:h-11 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-11 gap-2 px-6 text-[15px] pointer-coarse:h-12",
        // The one button of a painted card or a page.
        xl: "h-13 gap-2.5 rounded-xl px-7 text-[17px] [&_svg:not([class*='size-'])]:size-5",
        icon: "size-11",
        "icon-sm": "size-9 rounded-md pointer-coarse:size-11 [&_svg:not([class*='size-'])]:size-4",
        "icon-xs": "size-7 rounded-sm pointer-coarse:size-9 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** It is doing what it was asked: the spinner takes its icon's place and it can't be pressed twice. */
    loading?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      aria-disabled={asChild && disabled ? true : undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <LoaderCircle data-spinner="" aria-hidden="true" className="animate-spin" /> : null}
          {children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }
