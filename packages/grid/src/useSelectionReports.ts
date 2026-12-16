import { useEffect } from "react";

import type { DataGridProps } from "./gridProps";
import { type CellPos, type Range, sourceRange } from "./selection";
import { summarize } from "./summary";
import type { GridColumnBase } from "./types";

/** Tells the app about the selection (`onSelectionChange`), its summary (`onSelectionSummary`)
 * and the focused cell (`onFocusCell`), all in source columns. */
export function useSelectionReports<V, C extends GridColumnBase>(options: {
  props: DataGridProps<V, C>;
  range: Range | null;
  focus: CellPos | null;
  display: readonly number[];
  /** Changes with `display`. */
  displayKey: string;
  toSource: (pos: CellPos) => CellPos;
}): void {
  const { props, range, focus, display, displayKey, toSource } = options;
  const { rows, cells, onSelectionChange, onSelectionSummary, onFocusCell } = props;

  useEffect(() => {
    onSelectionChange?.(range ? sourceRange(range, display) : null);
    // Only the range matters, not the callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range?.top, range?.bottom, range?.left, range?.right, displayKey]);

  // Also after an edit changes a selected value.
  useEffect(() => {
    if (!onSelectionSummary) return;
    onSelectionSummary(summarize(rows, range ? sourceRange(range, display) : null, cells));
    // Only the range and the values matter, not the callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range?.top, range?.bottom, range?.left, range?.right, displayKey, rows, cells]);

  useEffect(() => {
    onFocusCell?.(focus ? toSource(focus) : null);
    // Only the position matters, not the callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.row, focus?.col, displayKey]);
}
