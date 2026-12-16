/** The transposed view (Dunlin task 11.6): one row as a list of fields, name and value. Pure.
 * The selection keeps grid coordinates: `row` is the shown row, `col` the field's display
 * column, so the grid's selection reporting, summary and find work unchanged. */
import { field } from "./copy";
import { type Bounds, type CellPos, type GridSelection, select } from "./selection";

type KeyInput = { key: string; shiftKey: boolean; mod: boolean };

const clampTo = (value: number, size: number) => Math.max(0, Math.min(value, size - 1));

/** The selection after a key in the transposed view, or `undefined` when the key does not
 * navigate. Up and down move between fields (shift extends); left and right go to the previous
 * or next row, keeping the field and dropping the range. */
export function navigateTransposed(
  selection: GridSelection,
  input: KeyInput,
  bounds: Bounds,
): GridSelection | undefined {
  if (bounds.rows === 0 || bounds.cols === 0) return undefined;
  const focus = selection?.focus ?? { row: 0, col: 0 };
  const toField = (col: number): CellPos => ({ row: focus.row, col: clampTo(col, bounds.cols) });
  const fields: Record<string, () => CellPos> = {
    ArrowUp: () => toField(input.mod ? 0 : focus.col - 1),
    ArrowDown: () => toField(input.mod ? bounds.cols - 1 : focus.col + 1),
    Home: () => toField(0),
    End: () => toField(bounds.cols - 1),
    PageUp: () => toField(focus.col - bounds.pageRows),
    PageDown: () => toField(focus.col + bounds.pageRows),
  };
  const moveField = fields[input.key];
  if (moveField) {
    return select(moveField(), input.shiftKey, selection ?? { anchor: focus, focus });
  }
  const rows: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
  const step = rows[input.key];
  if (step === undefined) return undefined;
  const pos = { row: clampTo(focus.row + step, bounds.rows), col: focus.col };
  return { anchor: pos, focus: pos };
}

/** The selected fields of `row` as TSV lines of name and value, in the given order. */
export function transposedTsv<V>(
  row: readonly V[],
  names: readonly string[],
  columns: readonly number[],
  copyText: (value: V) => string | null,
): string {
  return columns
    .map((col) => {
      const value = row[col];
      const text = value === undefined ? null : copyText(value);
      return `${field(names[col] ?? "")}\t${field(text)}`;
    })
    .join("\n");
}
