/**
 * What the parts share, so a field, a menu and a row feel like one set. Change
 * how something hovers or takes the keyboard here, not in the part.
 */

/**
 * Keyboard focus on anything you press. Never shown for a click. Don't add
 * `outline-none` beside it: that switches the ring off too.
 */
export const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** The same, for a row that fills its card: drawn inside, so the card's edge doesn't cut it. */
export const FOCUS_INSIDE = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

/** Anything you fill in: a text field, a select, a combobox. A quiet edge that darkens on hover and turns blue in use. */
export const FIELD =
  "bg-card border-input hover:border-ink-3 rounded-lg border text-base transition-[border-color,box-shadow,background-color] duration-150 outline-none md:text-[15px] " +
  "focus-visible:border-blue focus-visible:ring-blue/20 focus-visible:ring-3 " +
  "aria-invalid:border-destructive aria-invalid:ring-destructive/15 aria-invalid:ring-3 " +
  "disabled:bg-surface-2 disabled:text-ink-3 disabled:border-line-strong disabled:cursor-not-allowed";

/** A field that opens a list: a pointer, and it stays lit while its list is open. */
export const PICKER =
  FIELD +
  " aria-expanded:border-blue aria-expanded:ring-blue/20 aria-expanded:ring-3 group/picker flex min-w-0 max-w-full cursor-pointer items-center justify-between gap-2 ps-3.5 pe-3 text-start font-medium select-none";

/** The arrow of a field that opens a list. */
export const PICKER_ARROW = "text-ink-3 group-hover/picker:text-foreground size-4 shrink-0 transition-[rotate,color] duration-200 group-aria-expanded/picker:rotate-180 motion-reduce:transition-none";

/**
 * What floats over the page: a select's list, a menu, a popover. `transition-none` because `duration-150` alone
 * also eases the corner it grows from, which then slides there from the middle.
 */
export const FLOAT =
  "bg-popover text-popover-foreground z-50 rounded-xl shadow-[var(--shadow-float)] ring-1 ring-line outline-none transition-none duration-150 ease-out motion-reduce:animate-none! " +
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-97 data-[state=closed]:zoom-out-97 " +
  "data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1";

/** One line of what floats. The light follows the pointer and the arrow keys alike. */
export const FLOAT_ITEM =
  "relative flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-[15px] leading-snug outline-none select-none pointer-coarse:min-h-11 " +
  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-ink-3";
