"use client";

import { useEffect, useState } from "react";

/** The time in milliseconds, refreshed every minute, so a page left open keeps telling the truth. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
