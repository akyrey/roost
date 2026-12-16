import type { VirtualItem } from "@tanstack/react-virtual";
import type { ReactNode } from "react";

import { ROW_CLASS, type RowState } from "./rowState";
import { type ColumnGeometry, ROW_NUMBER_WIDTH, type Slot } from "./useColumnGeometry";

export const ROW_HEIGHT = 24;

type Props = {
  geometry: ColumnGeometry;
  rowItems: VirtualItem[];
  /** Height of every row together, without the header. */
  bodyHeight: number;
  rowOffset: number;
  rowState: (row: number) => RowState;
  header: (slot: Slot) => ReactNode;
  cell: (slot: Slot, row: number) => ReactNode;
  onSelectAll: () => void;
  onRowHeader: (row: number, extend: boolean) => void;
};

/** The header and the visible rows. Each row (and the header) holds one sticky group with the
 * row number and the frozen cells; the other cells are absolutely positioned (spike 11.2). */
export function GridTable(props: Props) {
  const { geometry, rowItems, bodyHeight, rowOffset } = props;
  const { totalWidth, stickyWidth, frozenSlots, scrolledSlots } = geometry;
  return (
    <div style={{ width: totalWidth, height: bodyHeight + ROW_HEIGHT, position: "relative" }}>
      <div
        role="row"
        aria-rowindex={1}
        className="sticky top-0 z-20 border-b border-zinc-700 bg-zinc-800"
        style={{ width: totalWidth, height: ROW_HEIGHT }}
      >
        <div
          data-frozen-group=""
          className="left-0 z-30 flex h-full bg-zinc-800"
          style={{ position: "sticky", width: stickyWidth }}
        >
          <div
            role="columnheader"
            aria-colindex={1}
            className="h-full shrink-0 px-2 py-1 text-right text-zinc-500"
            style={{ width: ROW_NUMBER_WIDTH }}
            onClick={props.onSelectAll}
          >
            #
          </div>
          {frozenSlots.map(props.header)}
        </div>
        {scrolledSlots.map(props.header)}
      </div>
      {rowItems.map((rowItem) => {
        const state = props.rowState(rowItem.index);
        return (
          <div
            key={rowItem.key}
            role="row"
            aria-rowindex={rowItem.index + 2}
            data-state={state}
            className={`absolute left-0 border-b border-zinc-800/80 ${ROW_CLASS[state]}`}
            style={{ top: ROW_HEIGHT + rowItem.start, height: ROW_HEIGHT, width: totalWidth }}
          >
            <div
              data-frozen-group=""
              className="left-0 z-10 flex h-full bg-zinc-900"
              style={{ position: "sticky", width: stickyWidth }}
            >
              <div
                role="rowheader"
                aria-colindex={1}
                className="h-full shrink-0 cursor-default px-2 py-1 text-right text-zinc-600"
                style={{ width: ROW_NUMBER_WIDTH }}
                onPointerDown={(e) => {
                  props.onRowHeader(rowItem.index, e.shiftKey);
                }}
              >
                {rowOffset + rowItem.index + 1}
              </div>
              {frozenSlots.map((slot) => props.cell(slot, rowItem.index))}
            </div>
            {scrolledSlots.map((slot) => props.cell(slot, rowItem.index))}
          </div>
        );
      })}
    </div>
  );
}
