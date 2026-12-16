import type { KeyboardEvent, RefObject } from "react";

import { KIND_CLASS, MATCH_CLASS } from "./present";
import { type Range, isSelected } from "./selection";
import type { CellAdapter, GridColumnBase } from "./types";
import type { MatchState } from "./useFind";

type Props<V, C extends GridColumnBase> = {
  listRef: RefObject<HTMLDivElement | null>;
  columns: C[];
  /** The shown row's values. */
  row: readonly V[];
  /** Its index in the page, and the page's row count. */
  rowIndex: number;
  rowCount: number;
  rowOffset: number;
  /** Source indexes of the shown columns, in display order: the fields. */
  display: readonly number[];
  cells: CellAdapter<V, C>;
  range: Range | null;
  focusCol: number | null;
  matchAt: (col: number) => MatchState;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onPick: (col: number, extend: boolean) => void;
  onActivate: (col: number) => void;
  onMenu: (col: number, at: { x: number; y: number }) => void;
  onRow: (row: number) => void;
  onBack: () => void;
};

/** One row as a list of names and values (task 11.6). */
export function TransposedView<V, C extends GridColumnBase>(props: Props<V, C>) {
  const { listRef, columns, row, rowIndex, rowCount, rowOffset, display, cells, range } = props;
  const { matchAt, onKeyDown, onPick, onActivate, onMenu, onRow, onBack, focusCol } = props;
  const number = rowOffset + rowIndex + 1;
  return (
    <div className="flex h-full flex-col font-mono text-xs">
      <div className="flex shrink-0 items-center gap-2 border-b border-zinc-700 bg-zinc-800 px-2 py-1 text-zinc-400">
        <span>
          Row {number} of {rowOffset + rowCount}
        </span>
        <button
          type="button"
          aria-label="Previous row"
          disabled={rowIndex <= 0}
          className="px-1 text-zinc-300 disabled:text-zinc-600"
          onClick={() => {
            onRow(rowIndex - 1);
          }}
        >
          ←
        </button>
        <button
          type="button"
          aria-label="Next row"
          disabled={rowIndex >= rowCount - 1}
          className="px-1 text-zinc-300 disabled:text-zinc-600"
          onClick={() => {
            onRow(rowIndex + 1);
          }}
        >
          →
        </button>
        <button type="button" className="ml-auto text-sky-300 hover:text-sky-100" onClick={onBack}>
          Back to the grid
        </button>
      </div>
      <div
        ref={listRef}
        role="grid"
        aria-label={`Row ${String(number)}`}
        aria-multiselectable="true"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-1 focus-visible:ring-sky-600"
      >
        {display.map((source, col) => {
          const column = columns[source];
          const value = row[source];
          if (!column || value === undefined) return null;
          const shown = cells.present(value, column);
          const selected = isSelected(range, rowIndex, col);
          const match = matchAt(col);
          const { detail } = cells.header(column);
          return (
            <div key={column.name} role="row" className="flex border-b border-zinc-800/80">
              <div
                role="rowheader"
                title={`${column.name}\n${detail}`}
                className="w-48 shrink-0 truncate bg-zinc-900 px-2 py-1 font-semibold text-zinc-300"
              >
                {column.name}
              </div>
              <div
                role="gridcell"
                aria-selected={selected}
                data-match={match}
                title={shown.text}
                className={`min-w-0 flex-1 px-2 py-1 ${selected ? "bg-sky-900/50" : ""} ${match ? MATCH_CLASS[match] : ""} ${focusCol === col ? "outline outline-1 -outline-offset-1 outline-sky-500" : ""}`}
                onPointerDown={(e) => {
                  if (e.button === 0) onPick(col, e.shiftKey);
                }}
                onDoubleClick={() => {
                  onActivate(col);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onMenu(col, { x: e.clientX, y: e.clientY });
                }}
              >
                <span className={`break-all ${KIND_CLASS[shown.kind]}`}>{shown.text}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
