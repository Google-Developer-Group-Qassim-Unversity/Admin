const openers = new WeakMap<EventTarget, Element | null>();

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
 * `Trigger`, and most of our windows open from state.
 */
export function returnFocus(event: Event) {
  const opener = event.currentTarget && openers.get(event.currentTarget);
  if (event.defaultPrevented || !(opener instanceof HTMLElement) || !opener.isConnected || opener === document.body) return;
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
