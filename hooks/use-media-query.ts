import * as React from "react";

/** Whether the screen matches, kept in step. False until the page is live in the browser. */
export function useMediaQuery(query: string) {
  const subscribe = React.useCallback(
    (changed: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", changed);
      return () => list.removeEventListener("change", changed);
    },
    [query],
  );
  return React.useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
