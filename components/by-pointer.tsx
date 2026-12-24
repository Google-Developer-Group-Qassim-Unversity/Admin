import type { ReactNode } from "react";

/** Words that differ by how the reader points: a mouse can drag a file, a finger can only choose one. */
export function ByPointer({ mouse, touch }: { mouse: ReactNode; touch: ReactNode }) {
  return (
    <>
      <span className="pointer-coarse:hidden">{mouse}</span>
      <span className="hidden pointer-coarse:inline">{touch}</span>
    </>
  );
}
