import {
  MAX_SUMMARY_CELLS,
  type SelectionSummary,
  type SummaryCells,
  describeSummary,
  summarize,
} from "./summary";

/** Values as an app might hold them: numbers tagged by type, text, or null. */
type Value =
  | { t: "int"; v: string }
  | { t: "decimal"; v: string }
  | { t: "float"; v: string }
  | { t: "text"; v: string }
  | { t: "null" };

const cells: SummaryCells<Value> = {
  copyText: (value) => (value.t === "null" ? null : value.v),
  numeric: (value) =>
    value.t === "int" || value.t === "decimal" || value.t === "float" ? value.v : null,
};

const fail = (): SelectionSummary => {
  throw new Error("expected a summary");
};

const int = (v: string): Value => ({ t: "int", v });
const column = (values: Value[]) => values.map((v) => [v]);
const all = (rows: Value[][]) => ({
  top: 0,
  bottom: rows.length - 1,
  columns: Array.from({ length: rows[0]?.length ?? 1 }, (_, i) => i),
});

describe("selection summary", () => {
  it("adds integers past 2^53 exactly", () => {
    const rows = column([int("9007199254740993"), int("1"), int("2")]);
    const summary = summarize(rows, all(rows), cells);
    expect(summary?.numbers).toEqual({
      sum: "9007199254740996",
      average: "3002399751580332",
      min: "1",
      max: "9007199254740993",
      approximate: false,
    });
  });

  it("marks sums with decimals or floats as approximate", () => {
    const rows = column([{ t: "decimal", v: "0.1" }, { t: "float", v: "0.2" }, int("1")]);
    const summary = summarize(rows, all(rows), cells);
    expect(summary?.numbers).toMatchObject({ sum: "1.3", approximate: true, min: "0.1", max: "1" });
    expect(describeSummary(summary ?? fail())).toContain("Sum ≈1.3");
  });

  it("reads exponents and negative numbers", () => {
    const rows = column([{ t: "float", v: "1e3" }, int("-5")]);
    expect(summarize(rows, all(rows), cells)?.numbers).toMatchObject({
      sum: "995",
      min: "-5",
      max: "1000",
    });
  });

  it("averages integers that do not divide evenly", () => {
    const rows = column([int("1"), int("2")]);
    expect(summarize(rows, all(rows), cells)?.numbers?.average).toBe("1.5");
  });

  it("counts nulls apart and skips them in the figures", () => {
    const rows = column([int("4"), { t: "null" }, int("6")]);
    const summary = summarize(rows, all(rows), cells);
    expect(summary).toMatchObject({ count: 2, nulls: 1 });
    expect(describeSummary(summary ?? fail())).toBe(
      "2 values, 1 null · Sum 10 · Avg 5 · Min 4 · Max 6",
    );
  });

  it("shows only the count when any value is not a number", () => {
    const rows = [[int("1"), { t: "text", v: "Ada" } as Value]];
    const summary = summarize(rows, all(rows), cells);
    expect(summary?.numbers).toBeNull();
    expect(describeSummary(summary ?? fail())).toBe("2 values");
  });

  it("shows only the count when a numeric text does not parse", () => {
    const rows = column([int("1"), { t: "float", v: "NaN" }]);
    expect(summarize(rows, all(rows), cells)?.numbers).toBeNull();
  });

  it("shows only the count for an adapter without numeric", () => {
    const rows = column([int("1"), int("2")]);
    const summary = summarize(rows, all(rows), { copyText: cells.copyText });
    expect(summary).toMatchObject({ count: 2, numbers: null });
  });

  it("counts every null selection as nulls", () => {
    const rows = column([{ t: "null" }, { t: "null" }]);
    const summary = summarize(rows, all(rows), cells);
    expect(summary).toMatchObject({ count: 0, nulls: 2, numbers: null });
    expect(describeSummary(summary ?? fail())).toBe("0 values, 2 null");
  });

  it("follows the selection's columns, not their neighbours", () => {
    const rows = [[int("1"), { t: "text", v: "x" } as Value, int("5")]];
    const summary = summarize(rows, { top: 0, bottom: 0, columns: [2, 0] }, cells);
    expect(summary?.numbers?.sum).toBe("6");
  });

  it("says nothing for one cell or no selection", () => {
    const rows = column([int("1")]);
    expect(summarize(rows, all(rows), cells)).toBeNull();
    expect(summarize(rows, null, cells)).toBeNull();
  });

  it("only counts a selection above the cap", () => {
    const range = { top: 0, bottom: MAX_SUMMARY_CELLS, columns: [0] };
    const summary = summarize([], range, cells);
    expect(summary).toMatchObject({ capped: true, count: MAX_SUMMARY_CELLS + 1, numbers: null });
    expect(describeSummary(summary ?? fail())).toBe("100,001 cells");
  });
});
