"use client";

import * as React from "react";

import { mainHue } from "@/lib/poster-color";

const known = new Map<string, number | null>();

/** The colour a poster lends its event (`lib/poster-color.ts`). Null until it is read, and when it has none. */
export function usePosterHue(src: string | null): number | null {
  const [, setRead] = React.useState(0);
  React.useEffect(() => {
    if (!src || known.has(src)) return;
    let live = true;
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 40;
      const paint = canvas.getContext("2d", { willReadFrequently: true });
      if (!paint) return;
      paint.drawImage(image, 0, 0, 32, 40);
      known.set(src, mainHue(paint.getImageData(0, 0, 32, 40).data));
      if (live) setRead((n) => n + 1);
    };
    // Through our own address: a picture from another one can be shown but not read.
    image.src = `/_next/image?url=${encodeURIComponent(src)}&w=64&q=75`;
    return () => {
      live = false;
    };
  }, [src]);
  return src ? (known.get(src) ?? null) : null;
}
