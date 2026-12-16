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
import { CellEditor } from "./CellEditor";
import { columnItems, headerItems } from "./columnMenu";
import { toTsv } from "./copy";
import { FindBar } from "./FindBar";
import type { DataGridProps } from "./gridProps";
import { GridTable, ROW_HEIGHT } from "./GridTable";
import { HeaderCell } from "./HeaderCell";
import { pressed } from "./keys";
import { moveColumn, setWidth } from "./layout";
import { rowState } from "./rowState";
import {
  type CellPos,
  type GridSelection,
  type Range,
  isSelected,
  navigate,
  rangeOf,
  select,
  selectAll,
  selectRow,
  sourceRange,
} from "./selection";
import { navigateTransposed, transposedTsv } from "./transposed";
import { TransposedView } from "./TransposedView";
import type { GridColumnBase } from "./types";
import { useCellEditing } from "./useCellEditing";
import { type Slot, useColumnGeometry } from "./useColumnGeometry";
import { useFind } from "./useFind";
import { useLayout } from "./useLayout";
import { useSelectionReports } from "./useSelectionReports";
import { columnWidth } from "./widths";

export type { DataGridProps } from "./gridProps";

const OVERSCAN_ROWS = 12;
/** Where a menu opened from the keyboard sits, inside the grid's top-left corner. */
const MENU_KEY_OFFSET = 24;

type Menu = { x: number; y: number; label: string; items: ContextMenuItem[] };

const plural = (count: number, noun: string) => `${String(count)} ${noun}${count === 1 ? "" : "s"}`;

/** Row- and column-virtualised grid with selection, keyboard navigation, a column layout
 * (resize, move, hide, freeze), find, a transposed view and copy. */
export function DataGrid<V, C extends GridColumnBase>(props: DataGridProps<V, C>) {
  const { columns, rows, cells, rowOffset = 0, sort = [], onSort, onActivate, onFollow } = props;
  const { edit } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<GridSelection>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  // Stable: the menu refocuses its first item whenever this changes.
  const closeMenu = useCallback(() => {
    setMenu(null);
  }, []);
  const [ownTransposed, setOwnTransposed] = useState(false);
  const transposed = props.transposed ?? ownTransposed;
  const [layout, updateLayout] = useLayout(props.layout, props.onLayoutChange);
  const names = useMemo(() => columns.map((c) => c.name), [columns]);
  const reset = props.resetKey ?? rows;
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

  const range = rangeOf(selection);
  const focus = selection?.focus ?? null;
  const focusGrid = () => {
    (transposed ? listRef : scrollRef).current?.focus();
  };
  const editor = useCellEditing({
    edit,
    size: { rows: rows.length, cols: display.length },
    toSource,
    range,
    focus,
    setSelection,
    focusGrid,
  });

  // A new result, or a new column layout, clears the selection (it is in display positions).
  useEffect(() => {
    setSelection(null);
    editor.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reset, columns, displayKey]);

  useSelectionReports({ props, range, focus, display, displayKey, toSource });

  // The view in use takes focus when it changes (not on mount).
  const shownView = useRef(transposed);
  useEffect(() => {
    if (shownView.current === transposed) return;
    shownView.current = transposed;
    focusGrid();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transposed]);

  const setTransposed = (next: boolean) => {
    // The list shows one row: keep only the focused cell.
    if (next && focus) setSelection({ anchor: focus, focus });
    if (props.transposed === undefined) setOwnTransposed(next);
    props.onTransposedChange?.(next);
  };

  const bounds = {
    rows: rows.length,
    cols: display.length,
    pageRows: Math.max(1, Math.floor((scrollRef.current?.clientHeight ?? 400) / ROW_HEIGHT) - 1),
  };

  const move = (next: GridSelection) => {
    setSelection(next);
    if (next && !transposed) {
      rowVirtualizer.scrollToIndex(next.focus.row);
      geometry.scrollToColumn(next.focus.col);
    }
  };

  const finder = useFind({
    rows,
    display,
    copyText: cells.copyText,
    outside: props.find,
    onFindResult: props.onFindResult,
    goTo: (pos) => {
      move({ anchor: pos, focus: pos });
    },
  });

  const copyBlock = (block: Range) => {
    const picked = sourceRange(block, display);
    if (transposed) {
      const row = rows[block.top] ?? [];
      const text = transposedTsv(row, names, picked.columns, cells.copyText);
      void copyWithToast(text, plural(picked.columns.length, "field"));
      return;
    }
    const count = block.bottom - block.top + 1;
    void copyWithToast(toTsv(rows, picked, cells.copyText), plural(count, "row"));
  };

  /** Opens a cell's menu: the cell is selected unless it is in the selection already. */
  const openCellMenu = (pos: CellPos, at: { x: number; y: number }) => {
    const inside = isSelected(range, pos.row, pos.col);
    const block =
      inside && range ? range : { top: pos.row, bottom: pos.row, left: pos.col, right: pos.col };
    if (!inside) setSelection({ anchor: pos, focus: pos });
    const source = toSource(pos);
    const name = names[source.col] ?? "";
    const own = [
      {
        label: "Copy",
        onSelect: () => {
          copyBlock(block);
        },
      },
      transposed
        ? {
            label: "Back to the grid",
            onSelect: () => {
              setTransposed(false);
            },
          }
        : {
            label: "Show this row as a list",
            onSelect: () => {
              setTransposed(true);
            },
          },
      ...(transposed ? [] : columnItems({ name, names, layout, update: updateLayout })),
    ];
    const items = [...own, ...(props.cellMenu?.(source) ?? [])];
    setMenu({ ...at, label: "Cell actions", items });
  };

  /** The context menu key, or ⇧F10, opens the focused cell's menu at the grid's corner. */
  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>): boolean => {
    const menuKey = event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey);
    if (!menuKey || !focus) return false;
    const box = event.currentTarget.getBoundingClientRect();
    openCellMenu(focus, { x: box.left + MENU_KEY_OFFSET, y: box.top + MENU_KEY_OFFSET });
    return true;
  };

  /** Keys both views share; returns whether the key was handled. */
  const onCommonKey = (event: KeyboardEvent<HTMLDivElement>): boolean => {
    if (pressed(event, "grid-find")) {
      finder.show();
      return true;
    }
    if (pressed(event, "grid-copy") && range) {
      copyBlock(range);
      return true;
    }
    if (onMenuKey(event)) return true;
    if (event.key === "Enter" && focus) {
      onActivate?.(toSource(focus));
      return true;
    }
    return false;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (editor.editing) return;
    const mod = isMac() ? event.metaKey : event.ctrlKey;
    // Editing keys first: Enter starts editing an editable cell before it activates one.
    if (editor.onKey(event, mod) || onCommonKey(event)) {
      event.preventDefault();
      return;
    }
    if (pressed(event, "grid-select-all")) {
      event.preventDefault();
      setSelection(selectAll(bounds));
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

  const onTransposedKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const mod = isMac() ? event.metaKey : event.ctrlKey;
    const row = focus?.row ?? 0;
    if (onCommonKey(event)) {
      event.preventDefault();
    } else if (pressed(event, "grid-select-all")) {
      event.preventDefault();
      if (display.length > 0) {
        setSelection({ anchor: { row, col: 0 }, focus: { row, col: display.length - 1 } });
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      setTransposed(false);
    } else {
      const input = { key: event.key, shiftKey: event.shiftKey, mod };
      const next = navigateTransposed(selection, input, bounds);
      if (next === undefined) return;
      event.preventDefault();
      setSelection(next);
    }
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

  const cell = (slot: Slot, rowIndex: number): ReactNode => {
    const column = columns[slot.source];
    const value = rows[rowIndex]?.[slot.source];
    if (!column || value === undefined) return null;
    const pos = { row: rowIndex, col: slot.display };
    const { editing } = editor;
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
          onChange={editor.setDraft}
          onFinish={editor.finish}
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
          if (!editor.start(pos)) onActivate?.(toSource(pos));
        }}
        onMenu={(at) => {
          openCellMenu(pos, at);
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

  const shownRow = Math.min(focus?.row ?? 0, Math.max(rows.length - 1, 0));
  return (
    <div className="relative h-full">
      {transposed ? (
        <TransposedView
          listRef={listRef}
          columns={columns}
          row={rows[shownRow] ?? []}
          rowIndex={shownRow}
          rowCount={rows.length}
          rowOffset={rowOffset}
          display={display}
          cells={cells}
          range={range}
          focusCol={focus?.col ?? null}
          matchAt={(col) => finder.matchAt({ row: shownRow, col })}
          onKeyDown={onTransposedKey}
          onPick={(col, extend) => {
            setSelection((current) => select({ row: shownRow, col }, extend, current));
          }}
          onActivate={(col) => {
            onActivate?.(toSource({ row: shownRow, col }));
          }}
          onMenu={(col, at) => {
            openCellMenu({ row: shownRow, col }, at);
          }}
          onRow={(row) => {
            const pos = { row, col: focus?.col ?? 0 };
            setSelection({ anchor: pos, focus: pos });
          }}
          onBack={() => {
            setTransposed(false);
          }}
        />
      ) : (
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
          <GridTable
            geometry={geometry}
            rowItems={rowVirtualizer.getVirtualItems()}
            bodyHeight={rowVirtualizer.getTotalSize()}
            rowOffset={rowOffset}
            rowState={(row) => rowState(edit?.mark(row))}
            header={header}
            cell={cell}
            onSelectAll={() => {
              setSelection(selectAll(bounds));
            }}
            onRowHeader={(row, extend) => {
              setSelection(selectRow(row, display.length, extend, selection));
            }}
          />
        </div>
      )}
      {menu && (
        <ContextMenu
          label={menu.label}
          x={menu.x}
          y={menu.y}
          items={menu.items}
          onClose={closeMenu}
        />
      )}
      {finder.open && (
        <FindBar
          find={finder}
          onClose={() => {
            finder.close();
            focusGrid();
          }}
        />
      )}
    </div>
  );
}
