import { SearchField } from "@/components/ui/search-field";
import { cn } from "@/lib/utils";

/**
 * Search plus a few select filters over a list. On a phone the search takes
 * the full width and the filters share a row beneath it; from sm up everything
 * sits on one wrapping line with `trailing` (a column menu) pushed to the end.
 * `inCard` makes it the head of the list's own card.
 */
export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder,
  searching,
  children,
  trailing,
  inCard = false,
  className,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  /** Results for what was typed are on the way. */
  searching?: boolean;
  /** The filter controls - selects, toggles. Each stretches on a phone. */
  children?: React.ReactNode;
  trailing?: React.ReactNode;
  inCard?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center", inCard && "border-line border-b p-3 sm:px-4", className)}>
      <SearchField value={search} onValueChange={onSearchChange} placeholder={searchPlaceholder} loading={searching} className="sm:max-w-[440px] sm:flex-1 sm:basis-72" />
      {children ? (
        <div className="flex min-w-0 flex-wrap gap-2 *:min-w-0 *:flex-1 sm:*:flex-none">
          {children}
        </div>
      ) : null}
      {trailing ? (
        <div className="text-ink-2 flex items-center flex-wrap justify-between gap-3 text-[14px] sm:ms-auto">
          {trailing}
        </div>
      ) : null}
    </div>
  );
}
