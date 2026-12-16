/** Find in the grid's loaded rows (Dunlin task 11.5). Pure. Matches use the adapter's
 * `copyText`, so they find what a copy would give, not the cut preview. */
import type { CellPos } from "./selection";

export type FindQuery = {
  query: string;
  /** `query` is a regular expression. */
  regex: boolean;
  caseSensitive: boolean;
};

export type FindResult = {
  /** Display positions, row by row, left to right. */
  matches: CellPos[];
  /** Why the regular expression is invalid; it then matches nothing. */
  error: string | null;
};

const NO_MATCHES: FindResult = { matches: [], error: null };

/** A test for one cell's text, or the regular expression's error. */
function matcher(find: FindQuery): ((text: string) => boolean) | string {
  if (find.regex) {
    try {
      const pattern = new RegExp(find.query, find.caseSensitive ? "u" : "iu");
      return (text) => pattern.test(text);
    } catch (caught) {
      return caught instanceof Error ? caught.message : "Invalid regular expression";
    }
  }
  if (find.caseSensitive) return (text) => text.includes(find.query);
  const needle = find.query.toLowerCase();
  return (text) => text.toLowerCase().includes(needle);
}

/** The cells of `rows` matching `find`, in the shown columns (`display`: source indexes in
 * display order). Null cells never match. */
export function findMatches<V>(
  rows: readonly (readonly V[])[],
  display: readonly number[],
  copyText: (value: V) => string | null,
  find: FindQuery,
): FindResult {
  if (find.query === "") return NO_MATCHES;
  const test = matcher(find);
  if (typeof test === "string") return { matches: [], error: test };
  const matches: CellPos[] = [];
  rows.forEach((row, rowIndex) => {
    display.forEach((source, col) => {
      const value = row[source];
      const text = value === undefined ? null : copyText(value);
      if (text !== null && test(text)) matches.push({ row: rowIndex, col });
    });
  });
  return { matches, error: null };
}
