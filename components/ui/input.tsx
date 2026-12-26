import * as React from "react"

import { FIELD } from "@/components/ui/styles"
import { cn } from "@/lib/utils"

/** One line to type in. A search is a `SearchField`. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(FIELD, "placeholder:text-ink-3 file:text-foreground h-11 w-full min-w-0 px-3.5 py-1 text-ellipsis file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium", className)}
      {...props}
    />
  )
}

export { Input }
