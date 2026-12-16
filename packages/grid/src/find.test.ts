import { findMatches } from "./find";

const rows = [
  ["1", "Ada Lovelace", null],
  ["2", "grace hopper", "ada@x"],
  ["3", "Alan", "a.b"],
];
const copyText = (value: string | null) => value;
const query = (text: string, flags: { regex?: boolean; caseSensitive?: boolean } = {}) => ({
  query: text,
  regex: flags.regex ?? false,
  caseSensitive: flags.caseSensitive ?? false,
});

describe("findMatches", () => {
  it("finds plain text in any case, row by row in display order", () => {
    const result = findMatches(rows, [2, 1, 0], copyText, query("ada"));

    expect(result).toEqual({
      matches: [
        { row: 0, col: 1 },
        { row: 1, col: 0 },
      ],
      error: null,
    });
  });

  it("matches case when asked", () => {
    expect(findMatches(rows, [0, 1, 2], copyText, query("Ada", { caseSensitive: true }))).toEqual({
      matches: [{ row: 0, col: 1 }],
      error: null,
    });
  });

  it("treats regex characters literally in plain mode", () => {
    expect(findMatches(rows, [0, 1, 2], copyText, query("a.b")).matches).toEqual([
      { row: 2, col: 2 },
    ]);
  });

  it("matches a regular expression", () => {
    const result = findMatches(rows, [0, 1, 2], copyText, query("^a.a", { regex: true }));

    expect(result.matches).toEqual([
      { row: 0, col: 1 },
      { row: 1, col: 2 },
      { row: 2, col: 1 },
    ]);
  });

  it("matches a regular expression with case", () => {
    const result = findMatches(
      rows,
      [0, 1, 2],
      copyText,
      query("^a", { regex: true, caseSensitive: true }),
    );

    expect(result.matches).toEqual([
      { row: 1, col: 2 },
      { row: 2, col: 2 },
    ]);
  });

  it("reports an invalid regular expression and matches nothing", () => {
    const result = findMatches(rows, [0, 1, 2], copyText, query("(", { regex: true }));

    expect(result.matches).toEqual([]);
    expect(result.error).toMatch(/./);
  });

  it("matches nothing for an empty query, and never a null cell", () => {
    expect(findMatches(rows, [0, 1, 2], copyText, query(""))).toEqual({
      matches: [],
      error: null,
    });
    expect(findMatches(rows, [2], copyText, query("null")).matches).toEqual([]);
  });
});
