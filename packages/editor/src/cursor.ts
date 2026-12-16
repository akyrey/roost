/** Where the cursor is, for a status bar: line and column, and the selection's size. Columns
 * and characters count code points, so an emoji counts once. */
import type { EditorState } from "@codemirror/state";

export type CursorInfo = {
  /** From 1. */
  line: number;
  /** From 1, in code points. */
  column: number;
  /** Code points selected; 0 without a selection. */
  selectedChars: number;
  /** Lines the selection touches; 0 without a selection. */
  selectedLines: number;
};

/** Code points; a low surrogate is the second unit of a pair. */
function codePoints(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit < 0xdc00 || unit > 0xdfff) count++;
  }
  return count;
}

/** The main selection's cursor of `state`. */
export function cursorInfo(state: EditorState): CursorInfo {
  const main = state.selection.main;
  const line = state.doc.lineAt(main.head);
  const column = codePoints(line.text.slice(0, main.head - line.from)) + 1;
  if (main.empty) return { line: line.number, column, selectedChars: 0, selectedLines: 0 };
  return {
    line: line.number,
    column,
    selectedChars: codePoints(state.sliceDoc(main.from, main.to)),
    selectedLines: state.doc.lineAt(main.to).number - state.doc.lineAt(main.from).number + 1,
  };
}

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** `Ln 12, Col 5`, plus `(34 chars, 3 lines)` with a selection. */
export function describeCursor(cursor: CursorInfo): string {
  const position = `Ln ${String(cursor.line)}, Col ${String(cursor.column)}`;
  if (cursor.selectedLines === 0) return position;
  const chars = plural(cursor.selectedChars, "char", "chars");
  return `${position} (${chars}, ${plural(cursor.selectedLines, "line", "lines")})`;
}
