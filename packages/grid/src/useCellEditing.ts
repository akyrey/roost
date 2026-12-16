/** Inline editing in the grid (task 7.7): which cell is being edited, how editing starts and
 * ends, and the editing keys. Cells are display positions; the app's `edit` gets source ones. */
import { type KeyboardEvent, useState } from "react";

import type { Editing } from "./CellEditor";
import { pressed } from "./keys";
import type { CellPos, GridSelection, Range } from "./selection";
import type { GridEditing } from "./types";

export type CellEditing = {
  editing: Editing | null;
  /** Clears the editor (a new page or layout). */
  cancel: () => void;
  setDraft: (draft: string) => void;
  /** Starts editing a cell the way its type is edited; returns whether anything happened. */
  start: (cell: CellPos, typed?: string) => boolean;
  /** Ends editing; `step` moves the selection after a successful commit. Returns whether
   * editing ended (an invalid value keeps it open). */
  finish: (commit: boolean, step?: { row: number; col: number }) => boolean;
  /** Handles an editing key; returns whether it did. */
  onKey: (event: KeyboardEvent<HTMLDivElement>, mod: boolean) => boolean;
};

export function useCellEditing<V>(options: {
  edit: GridEditing<V> | undefined;
  size: { rows: number; cols: number };
  toSource: (pos: CellPos) => CellPos;
  range: Range | null;
  focus: CellPos | null;
  setSelection: (selection: GridSelection) => void;
  /** Gives focus back to the grid after an edit. */
  focusGrid: () => void;
}): CellEditing {
  const { edit, size, toSource, range, focus, setSelection, focusGrid } = options;
  const [editing, setEditing] = useState<Editing | null>(null);

  const start = (cell: CellPos, typed?: string): boolean => {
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

  const finish = (commit: boolean, step?: { row: number; col: number }): boolean => {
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
          row: Math.max(0, Math.min(size.rows - 1, editing.cell.row + step.row)),
          col: Math.max(0, Math.min(size.cols - 1, editing.cell.col + step.col)),
        }
      : editing.cell;
    setSelection({ anchor: target, focus: target });
    focusGrid();
    // Tab carries on editing in the next cell, like a spreadsheet.
    const across =
      step !== undefined &&
      step.col !== 0 &&
      (target.row !== editing.cell.row || target.col !== editing.cell.col);
    if (across) start(target);
    return true;
  };

  /** The selected cells, as the app sees them. */
  const selectedCells = (block: Range): CellPos[] => {
    const picked: CellPos[] = [];
    for (let row = block.top; row <= block.bottom; row++) {
      for (let col = block.left; col <= block.right; col++) picked.push(toSource({ row, col }));
    }
    return picked;
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>, mod: boolean): boolean => {
    if (!edit || !range) return false;
    if (pressed(event, "grid-set-null")) {
      edit.onSetNull(selectedCells(range));
      return true;
    }
    if (pressed(event, "grid-delete-rows")) {
      const rows = Array.from({ length: range.bottom - range.top + 1 }, (_, i) => range.top + i);
      edit.onDeleteRows(rows);
      return true;
    }
    if (!focus) return false;
    if (pressed(event, "grid-edit")) return start(focus);
    // Typing starts editing with what was typed.
    const kind = edit.kind(toSource(focus));
    if (event.key.length === 1 && !mod && !event.altKey && kind !== "bool") {
      return kind !== "long" && start(focus, event.key);
    }
    return false;
  };

  return {
    editing,
    cancel: () => {
      setEditing(null);
    },
    setDraft: (draft) => {
      setEditing((current) => (current ? { ...current, draft, error: null } : current));
    },
    start,
    finish,
    onKey,
  };
}
