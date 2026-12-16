# Spike 11.2: frozen columns and Vim mode

Results for Dunlin's Phase 11 brief, task 11.2, checked in Roost against the packages pinned
here. Both halves are kept as regression tests: `packages/grid/src/frozenSpike.test.tsx` and
`packages/editor/src/vimSpike.test.ts`.

## Frozen columns with TanStack Virtual's column virtualisation

Versions: `@tanstack/react-virtual` 3.14.26 (`@tanstack/virtual-core` 3.19.11).

**Result: works, with one change to the brief's wording.** The column virtualiser does not need
to "skip" frozen indexes through a custom `rangeExtractor`: it is simpler for it to cover only the
unfrozen columns.

- Display columns `0 … f-1` are frozen; the virtualiser gets `count: columns - f`, so virtual
  index `i` is display column `f + i`.
- `scrollMargin: ROW_NUMBER_WIDTH + frozenWidth` tells it where the unfrozen columns start. Item
  `start` values then include the margin, so a cell's `left` is `item.start` (not
  `ROW_NUMBER_WIDTH + item.start` as today). `getTotalSize()` excludes the margin, so the content
  width is `ROW_NUMBER_WIDTH + frozenWidth + getTotalSize()`.
- `scrollPaddingStart: ROW_NUMBER_WIDTH + frozenWidth` makes `scrollToIndex` stop a column at the
  frozen group's right edge instead of under it (checked: column 30 with two 100 px frozen
  columns scrolls to `3056 - 256 = 2800`).
- As the grid scrolls, the window holds only unfrozen columns (checked at `scrollLeft` 2000).
  Its range is computed for the whole viewport, so a few columns under the frozen group are
  rendered too; they are covered by it and cost a few cells.
- With nothing frozen the margin is `ROW_NUMBER_WIDTH`, which is how the grid already places
  cells, so the default grid is unchanged.
- Frozen cells cannot be sticky themselves: every cell is absolutely positioned, and
  `position: sticky` does nothing on an absolutely positioned box. Each row (and the header) is
  a flex row whose only in-flow child is one group, `position: sticky; left: 0`, holding the row
  number and the frozen cells; the unfrozen cells stay absolutely positioned. This is the design
  in the brief's notes.
- Not checked here: jsdom has no layout, so the sticky group's actual pinning while scrolling
  needs a look in a real webview (Dunlin's manual smoke, or E2E 11.30).

## `@replit/codemirror-vim` with Roost's CodeMirror 6

Versions: `@replit/codemirror-vim` 6.4.0 (latest, published 2026-11-04) with
`@codemirror/view` 6.43.15, `state` 6.7.6, `commands` 6.11.1, `language` 6.13.1, `search` 6.7.2,
`codemirror` 6.0.2.

**Peer dependencies**: `@codemirror/{view,state,search,commands,language}` `6.x.x`, all met.
`@codemirror/search` was only a transitive dependency of `codemirror` in Roost; it is now listed
in `@roost/editor` explicitly. The library depends on `@replit/codemirror-vim-core` ^0.1.0.

**API (6.4.0)**: `vim(options?: { status?: boolean }): Extension`, `getCM(view)` (the CM5-style
adapter, or `null`), `Vim` (the Vim API: `map`, `defineEx`, …) and `CodeMirror` (the adapter
class; `CodeMirror.commands.save` is what `:w` / `:write` call). `vim({ status: true })` adds a
bottom panel (`.cm-vim-panel`) showing `--NORMAL--`, `--INSERT--`, `--VISUAL--`,
`--VISUAL LINE--`, `--VISUAL BLOCK--`, the keys of a pending command (e.g. `d`), and the `:`
prompt when one is open. That panel is the mode line; nothing else needs building.
`CodeMirror.commands.save` is one global for every editor, so `:w` must be routed per view
(Dunlin uses a `WeakMap<EditorView, () => void>`).

**Ordering**: Vim's keys are a `keydown` handler on its view plugin, not a keymap. Event handlers
run in extension order, and all keymaps (whatever their `Prec`) run from one handler placed where
the first keymap is, inside `basicSetup`. So:

- Put `vim()` **before `basicSetup`** (first in the list). Then Vim sees every key before any
  keymap, even one wrapped in `Prec.highest`.
- With Vim after `basicSetup`, `basicSetup`'s bindings win: in normal mode Enter inserts a line
  break instead of moving down (checked). Vim's own Escape still works, since `basicSetup`'s
  Escape commands do nothing then.
- Wrapping `vim()` in `Prec.highest` is not needed when it is first.

**App ⌘ shortcuts (macOS)**: Vim binds no ⌘ (`<D-…>`) keys. With Vim first and the app's keymap
at `Prec.highest`, ⌘↩, ⌘S, ⌘⇧F and ⌘. all reach the app in normal, insert and visual mode, and
never change the mode (checked). ⌘F still opens CodeMirror's search panel. Keep app keymaps at
`Prec.highest` regardless of Vim: at default precedence after `basicSetup`, ⌘↩ goes to
`basicSetup`'s `insertBlankLine` instead of the app (true without Vim too).

**`Ctrl` keys (and `Mod` off macOS)**: Vim takes these before every keymap, `Prec.highest`
included (checked):

- normal and visual mode: ⌃D ⌃U ⌃V ⌃R ⌃O ⌃A ⌃X ⌃E ⌃F ⌃B
- insert mode: ⌃W ⌃U ⌃D ⌃R, and ⌃C leaves insert mode

⌃↩, ⌃S, ⌃⇧F and ⌃. pass through. So on Windows and Linux, where `Mod` is Ctrl, an app shortcut
on one of the keys above does not work in Vim mode; none of Dunlin's or Whimbrel's editor
shortcuts is on them today. On macOS this only affects bindings written with `Ctrl-`.

**Escape**: belongs to Vim (leave insert or visual mode). An app's Escape binding in the editor
(Dunlin: cancel a run) does not fire in Vim mode, as the brief already says; a second key such
as ⌘. is needed.

## Changes to the brief

- "the column virtualiser then skips the frozen indexes": it is given only the unfrozen
  columns, with `scrollMargin` and `scrollPaddingStart` set to the sticky width.
- "it must come first": first means before `basicSetup`; `Prec` on the app's keymap does not
  change Vim's priority. App keymaps should stay `Prec.highest` for `basicSetup`'s sake.
- "App shortcuts that use ⌘ keep working in every Vim mode, because Vim binds no ⌘ keys":
  confirmed on macOS. Off macOS, `Mod` is Ctrl and the keys listed above are Vim's.
