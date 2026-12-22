import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Buttons are pills. `default` is the one main action of an area, `outline`
 * and `ghost` are everything beside it, `destructive` opens a deletion and
 * `madder` confirms it. The remaining coloured names are left from the previous
 * design and draw the main button.
 */
const buttonVariants = cva(
  "rounded-full border border-transparent bg-clip-padding text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:border-destructive [&_svg:not([class*='size-'])]:size-4 inline-flex items-center justify-center whitespace-nowrap transition-[background-color,color,box-shadow,transform,filter] duration-150 active:scale-[.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:bg-surface-3 disabled:text-ink-3 disabled:shadow-none [&_svg]:pointer-events-none shrink-0 [&_svg]:shrink-0 outline-none group/button select-none",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/88",
        outline: "bg-card text-foreground shadow-[inset_0_0_0_1.5px_var(--line-strong)] hover:bg-surface-2 aria-expanded:bg-surface-2",
        secondary: "bg-surface-2 text-foreground hover:bg-surface-3 aria-expanded:bg-surface-3",
        ghost: "text-foreground hover:bg-surface-2 aria-expanded:bg-surface-2 disabled:bg-transparent",
        destructive: "bg-red-soft text-red-ink hover:bg-red hover:text-on-door",
        // A field that opens a picker: drawn like `Input`, since that's how it reads in a form.
        field: "border-input bg-card text-foreground hover:border-ink-3 aria-expanded:border-blue rounded-lg text-base font-medium active:scale-100 md:text-[15px]",
        link: "text-blue underline-offset-4 hover:underline disabled:bg-transparent",
        ochre: "bg-primary text-primary-foreground hover:bg-primary/88",
        green: "bg-primary text-primary-foreground hover:bg-primary/88",
        madder: "bg-red text-on-door hover:bg-red/88",
        indigo: "bg-primary text-primary-foreground hover:bg-primary/88",
      },
      size: {
        default: "h-11 gap-2 px-5 has-data-[icon=inline-end]:pe-3 has-data-[icon=inline-start]:ps-3",
        xs: "h-7 gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-10 pointer-coarse:h-11 gap-1.5 px-4 text-sm has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2",
        lg: "h-11 pointer-coarse:h-12 gap-2 px-6 text-[15px] has-data-[icon=inline-end]:pe-4 has-data-[icon=inline-start]:ps-4",
        icon: "size-11",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-9 pointer-coarse:size-11",
        "icon-lg": "size-11 pointer-coarse:size-12",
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
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
