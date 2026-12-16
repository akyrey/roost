# Changelog

All notable changes to Roost. The format follows [Keep a Changelog](https://keepachangelog.com/),
and versions follow semver: while 0.x, a minor bump may break an app's use.

## [0.2.0] - 2026-12-16

The workbench release (Dunlin phase 11). Breaking for apps that use `onSelectionChange` or
`toTsv` from `@roost/grid`, and for apps that render `CodeEditor` (new peer dependencies).

### Breaking

- `@roost/grid`: `onSelectionChange` reports a `SelectionRange` —
  `{ top, bottom, columns }`, where `columns` lists the selected source column indexes in display
  order — instead of `{ top, left, bottom, right }`. Migrate: replace `left..right` loops with
  `range.columns`; with no layout, `columns` is `[left, …, right]`.
- `@roost/grid`: `toTsv(rows, selection, copyText, header?)` takes a `SelectionRange`, and
  `header` is indexed by source column.
- `@roost/editor`: `@replit/codemirror-vim` (^6.4.0) and `@codemirror/search` (^6.7.2) are peer
  dependencies; apps install both. Vim is loaded only when `keymap="vim"`.

### Added

- `@roost/grid`
  - Controlled column layout: `layout` / `onLayoutChange` with `GridLayout`
    `{ widths, order, hidden, frozen }` (uncontrolled when `layout` is left out). Helpers
    `EMPTY_LAYOUT`, `moveColumn`, `hideColumn`, `showColumn`, `showAll`, `freezeThrough`,
    `setWidth`, `pruneLayout`, `displayColumns`, `orderOf`, `frozenCount`.
  - Columns move by dragging a header or with the header menu (Move left / Move right); the
    menu also freezes through a column, hides it, and shows all columns.
  - Frozen columns stay put while the rest scroll; only unfrozen columns are virtualised.
  - `ColumnPicker`: a "Columns" button with a filterable checklist and "Show all", for an app's
    toolbar.
  - Copy skips hidden columns and follows the visible order.
  - Selection summary: `onSelectionSummary`, pure `summarize` / `describeSummary`,
    `MAX_SUMMARY_CELLS` (100 000), and `CellAdapter.numeric`. Integers sum exactly as BigInt;
    others are marked approximate; nulls are counted apart.
  - Find bar (⌘F / Ctrl+F, `GRID_KEYS["grid-find"]`): plain, match case and regular
    expression over each cell's copy text; Enter / ⇧Enter step through matches; "3 of 41 in
    this page"; an invalid pattern shows an error. `find` sets the query, `onFindResult`
    reports matches. `findMatches` is exported.
  - Transposed view of one row (`transposed` / `onTransposedChange`): one field per line, ↑/↓
    fields, ←/→ rows, Escape returns; copy gives `name\tvalue` lines.
  - Cell context menu with the grid's own items (Copy, Show this row as a list, Freeze through
    this column, Hide column) followed by the app's (`cellMenu(cell) => MenuItem[]`); opens on
    right click, ⇧F10 or the menu key.
- `@roost/editor`
  - `keymap: "standard" | "vim"`: Vim mode with its mode line; `:w` calls `onSave`. `loadVim`
    and `onVimSave` for editors built outside `CodeEditor`.
  - `onCursorChange(CursorInfo | null)` with line, column and selection size; `cursorInfo` and
    `describeCursor`.
- `@roost/ui`: `OpenTabsList`, a searchable list of open tabs with optional groups
  (`OpenTabRow`, `OpenTabGroup`).
- `@roost/shortcuts`: the minus key binds as `Mod--` or `Mod-Minus` and shows as `⌘−`.

### Fixed

- `@roost/ui`: `Modal` is at most 85% of the window high; its body scrolls and the header and
  footer stay visible.
