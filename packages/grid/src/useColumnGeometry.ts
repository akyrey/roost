/** Which columns the grid draws and where: the layout's order without hidden columns, the
 * frozen ones in a sticky group, the rest virtualised (spike 11.2: the virtualiser covers only
 * the unfrozen columns and is told where they start). */
import { useVirtualizer } from "@tanstack/react-virtual";
import { type RefObject, useEffect, useMemo } from "react";

import { type GridLayout, displayColumns, frozenCount } from "./layout";
import type { GridColumnBase } from "./types";
import { MIN_WIDTH, columnWidth } from "./widths";

export const ROW_NUMBER_WIDTH = 56;
const OVERSCAN_COLS = 4;

/** One drawn column: its display and source index, and `left` (null when frozen). */
export type Slot = {
  key: string;
  display: number;
  source: number;
  left: number | null;
  width: number;
};

export type ColumnGeometry = {
  /** Source indexes of the shown columns, in display order. */
  display: number[];
  frozen: number;
  /** Row number and frozen columns: the sticky group's width. */
  stickyWidth: number;
  totalWidth: number;
  frozenSlots: Slot[];
  scrolledSlots: Slot[];
  widthOf: (display: number) => number;
  /** Scrolls a display column into view (frozen ones always are). */
  scrollToColumn: (display: number) => void;
};

export function useColumnGeometry<V>(options: {
  columns: readonly GridColumnBase[];
  rows: readonly (readonly V[])[];
  /** Auto widths follow this (the page), not every pending edit. */
  reset: unknown;
  widthText: (value: V) => string;
  layout: GridLayout;
  scrollRef: RefObject<HTMLDivElement | null>;
}): ColumnGeometry {
  const { columns, rows, reset, widthText, layout, scrollRef } = options;
  const names = useMemo(() => columns.map((c) => c.name), [columns]);
  const autoWidths = useMemo(
    () => columns.map((c, i) => columnWidth(c.name, rows, i, widthText)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columns, reset, widthText],
  );
  const display = useMemo(() => displayColumns(names, layout), [names, layout]);
  const frozen = frozenCount(names, layout);
  const widthOf = (at: number): number => {
    const source = display[at] ?? -1;
    return layout.widths[names[source] ?? ""] ?? autoWidths[source] ?? MIN_WIDTH;
  };
  const frozenSlots: Slot[] = [];
  let stickyWidth = ROW_NUMBER_WIDTH;
  for (let at = 0; at < frozen; at++) {
    const source = display[at] ?? -1;
    frozenSlots.push({
      key: names[source] ?? "",
      display: at,
      source,
      left: null,
      width: widthOf(at),
    });
    stickyWidth += widthOf(at);
  }

  // The app does not use the React Compiler, so its memoisation warning does not apply.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    horizontal: true,
    count: display.length - frozen,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => widthOf(frozen + i),
    getItemKey: (i) => names[display[frozen + i] ?? -1] ?? i,
    overscan: OVERSCAN_COLS,
    scrollMargin: stickyWidth,
    scrollPaddingStart: stickyWidth,
  });
  const widthKey = display.map(widthOf).join(",");
  useEffect(() => {
    virtualizer.measure();
  }, [widthKey, frozen, virtualizer]);

  const scrolledSlots: Slot[] = virtualizer.getVirtualItems().map((item) => {
    const at = frozen + item.index;
    const source = display[at] ?? -1;
    return { key: String(item.key), display: at, source, left: item.start, width: item.size };
  });
  return {
    display,
    frozen,
    stickyWidth,
    totalWidth: stickyWidth + virtualizer.getTotalSize(),
    frozenSlots,
    scrolledSlots,
    widthOf,
    scrollToColumn: (at) => {
      if (at >= frozen) virtualizer.scrollToIndex(at - frozen);
    },
  };
}
