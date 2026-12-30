"use client";

import * as React from "react";

/**
 * Keeps a marker under the chosen one of a row (tabs, a toggle) and lets it
 * slide there when the choice moves. The row gets `--glide-x` and `--glide-w`
 * (`--glide-y` and `--glide-h` for one that can stack), and `data-glide="ready"` once the first place is taken, so nothing slides in
 * when the page opens. A row too long for the screen also scrolls to its chosen one.
 */
export function useGlide(chosen: string) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    let frame = 0;
    const place = () => {
      const el = row.querySelector<HTMLElement>(chosen);
      if (!el) {
        delete row.dataset.glide;
        return;
      }
      row.style.setProperty("--glide-x", `${el.offsetLeft}px`);
      row.style.setProperty("--glide-w", `${el.offsetWidth}px`);
      row.style.setProperty("--glide-y", `${el.offsetTop}px`);
      row.style.setProperty("--glide-h", `${el.offsetHeight}px`);
      row.dataset.glide ??= "";
      const a = row.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      // Moves the row only: `scrollIntoView` would scroll the page too.
      if (b.left < a.left || b.right > a.right) row.scrollBy({ left: b.left + b.width / 2 - (a.left + a.width / 2) });
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => (row.dataset.glide === "" ? (row.dataset.glide = "ready") : undefined));
    };
    place();
    // The row changes when a choice moves, a count arrives or the web font does.
    const size = new ResizeObserver(place);
    const watch = () => {
      size.disconnect();
      size.observe(row);
      for (const child of row.children) size.observe(child);
    };
    watch();
    const moved = new MutationObserver((changes) => {
      if (changes.some((c) => c.type === "childList")) watch();
      place();
    });
    moved.observe(row, { subtree: true, childList: true, attributeFilter: ["aria-selected", "aria-checked", "aria-current"] });
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      moved.disconnect();
    };
  }, [chosen]);

  return ref;
}
