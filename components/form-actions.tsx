import { cn } from "@/lib/utils";

/**
 * The save / cancel row at the end of a long form. On a phone it sticks to
 * the bottom, in place of the tab bar, so the primary action is always in thumb reach
 * without scrolling back down; from md up it is a card that floats at the bottom of the page,
 * above the tab bar while there is one.
 */
export function FormActions({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-action-bar=""
      className={cn(
        "bg-card border-line sticky bottom-0 z-30 -mx-4 flex gap-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] *:flex-1",
        "md:border-line md:max-lg:bottom-24 lg:bottom-4 md:mx-0 md:justify-end md:rounded-xl md:border md:px-4 md:py-3 md:shadow-[var(--shadow-float)] md:*:flex-none",
        className,
      )}
    >
      {children}
    </div>
  );
}
