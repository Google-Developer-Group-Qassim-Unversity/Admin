import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

/** Something is on its way, where there is no button to carry it (`Button loading`) and no shape to hold its place (`Skeleton`). */
export function Spinner({ className, ...props }: React.ComponentProps<typeof LoaderCircle>) {
  return <LoaderCircle aria-hidden="true" className={cn("text-ink-3 size-4 shrink-0 animate-spin", className)} {...props} />;
}
