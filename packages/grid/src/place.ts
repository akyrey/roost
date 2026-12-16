import type { CSSProperties } from "react";

/** Where a cell sits: scrolled cells are absolutely positioned at `left`; frozen cells (`left`
 * null) flow inside their row's sticky group. */
export function place(
  left: number | null,
  width: number,
): { className: string; style: CSSProperties } {
  return left === null
    ? { className: "relative shrink-0", style: { width } }
    : { className: "absolute top-0", style: { left, width } };
}
