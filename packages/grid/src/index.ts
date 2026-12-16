// @roost/grid: a row- and column-virtualised grid with selection, keyboard navigation,
// resizing, copy and optional inline editing, generic over the app's values and columns.
export { ColumnPicker } from "./ColumnPicker";
export { DataGrid, type DataGridProps } from "./DataGrid";
export type { MenuItem } from "./gridProps";
export { toTsv } from "./copy";
export { type FindQuery, type FindResult, findMatches } from "./find";
export type { FindReport } from "./useFind";
export { GRID_KEYS, type GridShortcutId } from "./keys";
export {
  EMPTY_LAYOUT,
  type GridLayout,
  displayColumns,
  freezeThrough,
  frozenCount,
  hideColumn,
  moveColumn,
  orderOf,
  pruneLayout,
  setWidth,
  showAll,
  showColumn,
} from "./layout";
export { KIND_CLASS, preview } from "./present";
export {
  type Bounds,
  type CellPos,
  type GridSelection,
  type Range,
  type SelectionRange,
  isSelected,
  navigate,
  rangeOf,
  select,
  selectAll,
  selectRow,
  sourceRange,
} from "./selection";
export {
  MAX_SUMMARY_CELLS,
  type SelectionSummary,
  type SummaryCells,
  type SummaryNumbers,
  describeSummary,
  summarize,
} from "./summary";
export type {
  CellAdapter,
  CellKind,
  EditorKind,
  GridColumnBase,
  GridEditing,
  HeaderBadge,
  Parsed,
  Presentation,
  RowMark,
  SortKey,
} from "./types";
export { MAX_AUTO_WIDTH, MIN_WIDTH, columnWidth, widthFor } from "./widths";
