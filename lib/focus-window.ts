const openers = new WeakMap<EventTarget, Element | null>();

/** The last places the keyboard was, newest first, for when the opener itself is gone. */
let visited: HTMLElement[] = [];
if (typeof document !== "undefined")
  document.addEventListener("focusin", (event) => {
    const el = event.target;
    if (el instanceof HTMLElement && el !== document.body) visited = [el, ...visited.filter((v) => v !== el && v.isConnected)].slice(0, 12);
  });

/** Can take the keyboard now, and isn't part of a window that is closing. */
const reachable = (el: Element | null | undefined, closing: Element): el is HTMLElement =>
  el instanceof HTMLElement &&
  el !== document.body &&
  el.isConnected &&
  !el.matches(":disabled") &&
  !closing.contains(el) &&
  el.checkVisibility() &&
  !el.closest('[inert], :is([role="dialog"], [role="alertdialog"], [role="menu"])[data-state="closed"]');

/** Puts the keyboard somewhere once React has drawn a change that took its place away. */
export function focusNext(find: () => HTMLElement | null | undefined) {
  requestAnimationFrame(() => find()?.focus({ preventScroll: true }));
}

/** Remembers what the keyboard was on when a window opened, for `returnFocus`. */
function rememberOpener(event: Event) {
  if (event.currentTarget) openers.set(event.currentTarget, document.activeElement);
}

/** A confirm starts on its cancel button, so Enter never does the risky thing. */
export function focusCancel(event: Event) {
  rememberOpener(event);
  const cancel = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-slot="alert-dialog-cancel"]');
  if (!cancel) return;
  event.preventDefault();
  cancel.focus({ preventScroll: true });
}

/**
 * Closing goes back to what opened the window. Radix only does that for its own
 * `Trigger`, and most of our windows open from state. When the opener is gone
 * (a removed row, a window that has closed too), it is the last place before it.
 */
export function returnFocus(event: Event) {
  const closing = event.currentTarget;
  if (event.defaultPrevented || !(closing instanceof HTMLElement)) return;
  const opener = [openers.get(closing), ...visited].find((el) => reachable(el, closing));
  if (!opener) return;
  event.preventDefault();
  opener.focus({ preventScroll: true });
}

/**
 * Where the keyboard starts when a sheet or a dialog opens: in a dialog's first
 * text field, ready to type (not on touch, where the keyboard would cover it),
 * else on the window itself. Never on whichever button happens to come first: a
 * ring on the close button or a help icon says nothing.
 */
export function focusWindow(event: Event) {
  const opened = event.currentTarget as HTMLElement;
  rememberOpener(event);
  event.preventDefault();
  const field = opened.dataset.slot === "dialog-content" && window.matchMedia("(pointer: fine)").matches ? opened.querySelector<HTMLElement>('input:not([type="hidden"],[type="file"],[type="checkbox"],[type="radio"],[type="range"],:disabled), textarea:not(:disabled)') : null;
  (field ?? opened).focus({ preventScroll: true });
}
