/** Copying a selected range as tab-separated values. */
import type { SelectionRange } from "./selection";

/** A field needs quoting when it holds a tab, a line break or a quote (spreadsheet rules). */
export function field(text: string | null): string {
  if (text === null) return "";
  return /[\t\n\r"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The selected cells as TSV, in the selection's column order; `header` holds every column's
 * name by source index, and adds a first line of the selected ones. */
export function toTsv<V>(
  rows: readonly (readonly V[])[],
  selection: SelectionRange,
  copyText: (value: V) => string | null,
  header?: readonly string[],
): string {
  const lines: string[] = [];
  if (header) lines.push(selection.columns.map((col) => header[col] ?? "").join("\t"));
  for (let row = selection.top; row <= selection.bottom; row++) {
    const cells = rows[row] ?? [];
    const line = selection.columns.map((col) => {
      const value = cells[col];
      return field(value === undefined ? null : copyText(value));
    });
    lines.push(line.join("\t"));
  }
  return lines.join("\n");
}
