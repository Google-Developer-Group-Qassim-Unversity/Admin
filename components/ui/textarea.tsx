import * as React from "react"

import { FIELD } from "@/components/ui/styles"
import { cn } from "@/lib/utils"

/** More than one line to type in. It grows with what is written. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(FIELD, "placeholder:text-ink-3 flex field-sizing-content min-h-24 w-full px-3.5 py-2.5", className)} {...props} />
}

export { Textarea }
