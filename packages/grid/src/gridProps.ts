import type { ContextMenuItem } from "@roost/ui";

import type { FindQuery } from "./find";
import type { GridLayout } from "./layout";
import type { CellPos, SelectionRange } from "./selection";
import type { SelectionSummary } from "./summary";
import type { CellAdapter, GridColumnBase, GridEditing, SortKey } from "./types";
import type { FindReport } from "./useFind";

/** An item of the grid's context menus. */
export type MenuItem = ContextMenuItem;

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
  /** The app's items for a cell's context menu (source position), after the grid's own: Copy,
   * Show this row as a list, Freeze through this column, Hide column. */
  cellMenu?: (cell: CellPos) => MenuItem[];
  /** Inline editing (task 7.7); without it the grid is read-only. */
  edit?: GridEditing<V>;
  /** Sets the find bar's query from outside; the bar opens with it whenever it changes. ⌘F
   * opens the bar while the grid has focus. */
  find?: FindQuery;
  /** The find bar's match count, the current match's index and a regex error. */
  onFindResult?: (result: FindReport) => void;
  /** One row shown as a list of names and values. Without it the grid keeps its own state. */
  transposed?: boolean;
  /** The view was switched (the cell menu, Escape or "Back to the grid" in the list). */
  onTransposedChange?: (transposed: boolean) => void;
  /** Column widths, order, hidden and frozen columns. Without it the grid keeps its own. */
  layout?: GridLayout;
  /** Every layout change (resize, move, hide, freeze), controlled or not. */
  onLayoutChange?: (layout: GridLayout) => void;
};
