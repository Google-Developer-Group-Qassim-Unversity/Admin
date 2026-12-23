import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "bg-card border-input focus-visible:border-blue focus-visible:ring-blue-soft aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 h-11 rounded-lg border px-3.5 py-1 text-base hover:border-ink-3 transition-[color,border-color,box-shadow] file:h-7 file:text-sm file:font-medium focus-visible:ring-4 aria-invalid:ring-[3px] md:text-[15px] file:text-foreground placeholder:text-ink-3 w-full min-w-0 text-ellipsis outline-none file:inline-flex file:border-0 file:bg-transparent disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Input }
