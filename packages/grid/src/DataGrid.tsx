import { ContextMenu, type ContextMenuItem, copyWithToast } from "@roost/ui";
import { isMac } from "@roost/shortcuts";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Cell } from "./Cell";
import { CellEditor, type Editing } from "./CellEditor";
import { headerItems } from "./columnMenu";
import { toTsv } from "./copy";
import type { FindQuery } from "./find";
import { FindBar } from "./FindBar";
import { HeaderCell } from "./HeaderCell";
import { pressed } from "./keys";
import { type GridLayout, moveColumn, setWidth } from "./layout";
import { ROW_CLASS, rowState } from "./rowState";
import { type SelectionSummary, summarize } from "./summary";
import {
  type CellPos,
  type GridSelection,
  type SelectionRange,
  isSelected,
  navigate,
  rangeOf,
  select,
  selectAll,
  selectRow,
  sourceRange,
} from "./selection";
import type { CellAdapter, GridColumnBase, GridEditing, SortKey } from "./types";
import { ROW_NUMBER_WIDTH, type Slot, useColumnGeometry } from "./useColumnGeometry";
import { type FindReport, useFind } from "./useFind";
import { useLayout } from "./useLayout";
import { columnWidth } from "./widths";

/** Cell positions handed to the app (`onFocusCell`, `onActivate`, `onFollow`, `edit`) use source
 * column indexes, whatever the layout shows. */
export type DataGridProps<V, C extends GridColumnBase> = {
  columns: C[];
  rows: V[][];
  /** How values and columns are shown, sized and copied. */
  cells: CellAdapter<V, C>;
  /** Row numbers start after this many rows (the page offset). */
  rowOffset?: number;
  /** Server-side sort shown in the headers; clicking a header calls `onSort`. */
  sort?: SortKey[];
  onSort?: (column: string, additive: boolean) => void;
  /** The focused cell changed (the cell viewer follows it). */
  onFocusCell?: (cell: CellPos | null) => void;
  /** Enter or double-click on a cell. */
  onActivate?: (cell: CellPos) => void;
  /** The link in a foreign key cell. */
  onFollow?: (cell: CellPos) => void;
  /** Changing this clears the selection (a new page); defaults to `rows`. */
  resetKey?: unknown;
  /** The selected cells changed: rows, and source columns in display order. */
  onSelectionChange?: (selection: SelectionRange | null) => void;
  /** The selection's count (and sum, average, minimum and maximum when every value is a
   * number, read through `cells.numeric`); `null` for one cell or none. */
  onSelectionSummary?: (summary: SelectionSummary | null) => void;
  /** Inline editing (task 7.7); without it the grid is read-only. */
  edit?: GridEditing<V>;
  /** Sets the find bar's query from outside; the bar opens with it whenever it changes. ⌘F
   * opens the bar while the grid has focus. */
  find?: FindQuery;
  /** The find bar's match count, the current match's index and a regex error. */
  onFindResult?: (result: FindReport) => void;
  /** Column widths, order, hidden and frozen columns. Without it the grid keeps its own. */
  layout?: GridLayout;
  /** Every layout change (resize, move, hide, freeze), controlled or not. */
  onLayoutChange?: (layout: GridLayout) => void;
};

const ROW_HEIGHT = 24;
const OVERSCAN_ROWS = 12;

type Menu = { x: number; y: number; label: string; items: ContextMenuItem[] };

/** Row- and column-virtualised grid with selection, keyboard navigation, a column layout
 * (resize, move, hide, freeze) and copy. */
export function DataGrid<V, C extends GridColumnBase>({
  columns,
  rows,
  cells,
  rowOffset = 0,
  sort = [],
  onSort,
  onFocusCell,
  onActivate,
  onFollow,
  resetKey,
  onSelectionChange,
  onSelectionSummary,
  edit,
  layout: controlledLayout,
  onLayoutChange,
  find,
  onFindResult,
}: DataGridProps<V, C>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<GridSelection>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  // Stable: the menu refocuses its first item whenever this changes.
  const closeMenu = useCallback(() => {
    setMenu(null);
  }, []);
  const [layout, updateLayout] = useLayout(controlledLayout, onLayoutChange);
  const names = useMemo(() => columns.map((c) => c.name), [columns]);
  const reset = resetKey ?? rows;
  const geometry = useColumnGeometry({
    columns,
    rows,
    reset,
    widthText: cells.widthText,
    layout,
    scrollRef,
  });
  const { display } = geometry;
  const displayKey = display.join(",");
  /** A display position as the app sees it. */
  const toSource = (pos: CellPos): CellPos => ({ row: pos.row, col: display[pos.col] ?? -1 });

  const dragging = useRef(false);
  useEffect(() => {
    const stop = () => {
      dragging.current = false;
    };
    window.addEventListener("pointerup", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
    };
  }, []);

  // The app does not use the React Compiler, so its memoisation warning does not apply.
  // eslint-disable-next-line react-hooks/incompatible-library
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN_ROWS,
    scrollPaddingStart: ROW_HEIGHT,
  });

  // A new result, or a new column layout, clears the selection (it is in display positions).
  useEffect(() => {
    setSelection(null);
    setEditing(null);
  }, [reset, columns, displayKey]);

  const range = rangeOf(selection);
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
  const focus = selection?.focus ?? null;
  useEffect(() => {
    onFocusCell?.(focus ? toSource(focus) : null);
    // Only the position matters, not the callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.row, focus?.col, displayKey]);

  const bounds = {
    rows: rows.length,
    cols: display.length,
    pageRows: Math.max(1, Math.floor((scrollRef.current?.clientHeight ?? 400) / ROW_HEIGHT) - 1),
  };

  const move = (next: GridSelection) => {
    setSelection(next);
    if (next) {
      rowVirtualizer.scrollToIndex(next.focus.row);
      geometry.scrollToColumn(next.focus.col);
    }
  };

  const finder = useFind({
    rows,
    display,
    copyText: cells.copyText,
    outside: find,
    onFindResult,
    goTo: (pos) => {
      move({ anchor: pos, focus: pos });
    },
  });

  /** Starts editing a cell the way its type is edited; returns whether anything happened. */
  const startEdit = (cell: CellPos, typed?: string): boolean => {
    if (!edit || edit.mark(cell.row).deleted) return false;
    const source = toSource(cell);
    switch (edit.kind(source)) {
      case "text":
      case "number":
      case "temporal":
        setEditing({ cell, draft: typed ?? edit.initialText(source), error: null });
        return true;
      case "bool":
        edit.onToggle(source);
        return true;
      case "long":
        edit.onEditLong(source);
        return true;
      case "binary":
      case "none":
        return false;
    }
  };

  /** Ends editing; `move` steps the selection after a successful commit. */
  const finishEdit = (commit: boolean, step?: { row: number; col: number }): boolean => {
    if (!editing || !edit) return true;
    if (commit) {
      const parsed = edit.parse(toSource(editing.cell), editing.draft);
      if ("error" in parsed) {
        setEditing({ ...editing, error: parsed.error });
        return false;
      }
      edit.onCommit(toSource(editing.cell), parsed.value);
    }
    setEditing(null);
    const target = step
      ? {
          row: Math.max(0, Math.min(rows.length - 1, editing.cell.row + step.row)),
          col: Math.max(0, Math.min(display.length - 1, editing.cell.col + step.col)),
        }
      : editing.cell;
    setSelection({ anchor: target, focus: target });
    scrollRef.current?.focus();
    // Tab carries on editing in the next cell, like a spreadsheet.
    const across =
      step !== undefined &&
      step.col !== 0 &&
      (target.row !== editing.cell.row || target.col !== editing.cell.col);
    if (across) startEdit(target);
    return true;
  };

  /** The selected cells, as the app sees them. */
  const selectedCells = (): CellPos[] => {
    if (!range) return [];
    const picked: CellPos[] = [];
    for (let row = range.top; row <= range.bottom; row++) {
      for (let col = range.left; col <= range.right; col++) picked.push(toSource({ row, col }));
    }
    return picked;
  };

  const onEditKeys = (event: KeyboardEvent<HTMLDivElement>, mod: boolean): boolean => {
    if (!edit || !range) return false;
    if (pressed(event, "grid-set-null")) {
      edit.onSetNull(selectedCells());
      return true;
    }
    if (pressed(event, "grid-delete-rows")) {
      const selectedRows = Array.from(
        { length: range.bottom - range.top + 1 },
        (_, i) => range.top + i,
      );
      edit.onDeleteRows(selectedRows);
      return true;
    }
    if (!focus) return false;
    if (pressed(event, "grid-edit")) return startEdit(focus);
    // Typing starts editing with what was typed.
    const kind = edit.kind(toSource(focus));
    if (event.key.length === 1 && !mod && !event.altKey && kind !== "bool") {
      return kind !== "long" && startEdit(focus, event.key);
    }
    return false;
  };

  const copySelection = () => {
    if (!range) return;
    const count = range.bottom - range.top + 1;
    void copyWithToast(
      toTsv(rows, sourceRange(range, display), cells.copyText),
      `${count} ${count === 1 ? "row" : "rows"}`,
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (editing) return;
    const mod = isMac() ? event.metaKey : event.ctrlKey;
    if (pressed(event, "grid-find")) {
      event.preventDefault();
      finder.show();
      return;
    }
    if (onEditKeys(event, mod)) {
      event.preventDefault();
      return;
    }
    if (pressed(event, "grid-select-all")) {
      event.preventDefault();
      setSelection(selectAll(bounds));
      return;
    }
    if (pressed(event, "grid-copy") && range) {
      event.preventDefault();
      copySelection();
      return;
    }
    if (event.key === "Enter" && focus) {
      event.preventDefault();
      onActivate?.(toSource(focus));
      return;
    }
    if (pressed(event, "grid-clear-selection")) {
      setSelection(null);
      return;
    }
    const next = navigate(selection, { key: event.key, shiftKey: event.shiftKey, mod }, bounds);
    if (next === undefined) return;
    event.preventDefault();
    move(next);
  };

  const startResize = (event: PointerEvent<HTMLDivElement>, at: number) => {
    event.preventDefault();
    event.stopPropagation();
    const name = names[display[at] ?? -1] ?? "";
    const startX = event.clientX;
    const startWidth = geometry.widthOf(at);
    const onMove = (e: globalThis.PointerEvent) => {
      updateLayout((current) => setWidth(current, name, startWidth + e.clientX - startX));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const autoSize = (at: number) => {
    const source = display[at] ?? -1;
    const column = columns[source];
    if (!column) return;
    const width = columnWidth(column.name, rows, source, cells.widthText, true);
    updateLayout((current) => setWidth(current, column.name, width));
  };

  const header = (slot: Slot): ReactNode => {
    const column = columns[slot.source];
    if (!column) return null;
    return (
      <HeaderCell
        key={slot.key}
        column={column}
        {...cells.header(column)}
        index={slot.display}
        left={slot.left}
        width={slot.width}
        sort={sort}
        onSort={onSort}
        onResize={startResize}
        onAutoSize={autoSize}
        onMenu={(name, e) => {
          const items = headerItems({ name, names, layout, update: updateLayout });
          setMenu({ x: e.clientX, y: e.clientY, label: `Column ${name}`, items });
        }}
        onDropColumn={(moved, target) => {
          updateLayout((current) => moveColumn(current, names, moved, target));
        }}
      />
    );
  };

  const cell = (slot: Slot, rowIndex: number, row: readonly V[]): ReactNode => {
    const column = columns[slot.source];
    const value = row[slot.source];
    if (!column || value === undefined) return null;
    const pos = { row: rowIndex, col: slot.display };
    if (editing && editing.cell.row === pos.row && editing.cell.col === pos.col && edit) {
      return (
        <CellEditor
          key={slot.key}
          left={slot.left}
          displayCol={slot.display}
          width={slot.width}
          columnName={column.name}
          editing={editing}
          hint={edit.hint(toSource(pos))}
          onChange={(draft) => {
            setEditing({ ...editing, draft, error: null });
          }}
          onFinish={finishEdit}
        />
      );
    }
    const mark = edit?.mark(rowIndex);
    return (
      <Cell
        key={slot.key}
        edited={mark?.edited.includes(column.name) ?? false}
        original={mark?.originals[column.name]}
        value={value}
        cells={cells}
        column={column}
        colIndex={slot.display}
        left={slot.left}
        width={slot.width}
        selected={isSelected(range, pos.row, pos.col)}
        focused={focus?.row === pos.row && focus.col === pos.col}
        match={finder.matchAt(pos)}
        onPointerDown={(extend) => {
          dragging.current = true;
          setSelection((current) => select(pos, extend, current));
        }}
        onPointerEnter={() => {
          if (dragging.current) setSelection((current) => select(pos, true, current));
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onActivate={() => {
          if (!startEdit(pos)) onActivate?.(toSource(pos));
        }}
        onFollow={
          onFollow && column.references
            ? () => {
                onFollow(toSource(pos));
              }
            : undefined
        }
      />
    );
  };

  const { totalWidth, stickyWidth, frozenSlots, scrolledSlots } = geometry;
  return (
    <div className="relative h-full">
      <div
        ref={scrollRef}
        role="grid"
        aria-rowcount={rows.length + 1}
        aria-colcount={display.length + 1}
        aria-multiselectable="true"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="relative h-full overflow-auto font-mono text-xs outline-none focus-visible:ring-1 focus-visible:ring-sky-600"
      >
        <div
          style={{
            width: totalWidth,
            height: rowVirtualizer.getTotalSize() + ROW_HEIGHT,
            position: "relative",
          }}
        >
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
                onClick={() => {
                  setSelection(selectAll(bounds));
                }}
              >
                #
              </div>
              {frozenSlots.map(header)}
            </div>
            {scrolledSlots.map(header)}
          </div>
          {rowVirtualizer.getVirtualItems().map((rowItem) => {
            const row = rows[rowItem.index] ?? [];
            const state = rowState(edit?.mark(rowItem.index));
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
                      setSelection(selectRow(rowItem.index, display.length, e.shiftKey, selection));
                    }}
                  >
                    {rowOffset + rowItem.index + 1}
                  </div>
                  {frozenSlots.map((slot) => cell(slot, rowItem.index, row))}
                </div>
                {scrolledSlots.map((slot) => cell(slot, rowItem.index, row))}
              </div>
            );
          })}
        </div>
        {menu && (
          <ContextMenu
            label={menu.label}
            x={menu.x}
            y={menu.y}
            items={menu.items}
            onClose={closeMenu}
          />
        )}
      </div>
      {finder.open && (
        <FindBar
          find={finder}
          onClose={() => {
            finder.close();
            scrollRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
