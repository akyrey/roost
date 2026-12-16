import { navigateTransposed, transposedTsv } from "./transposed";

const bounds = { rows: 3, cols: 4, pageRows: 10 };
const at = (row: number, col: number) => ({ row, col });
const key = (k: string, shiftKey = false, mod = false) => ({ key: k, shiftKey, mod });

describe("navigateTransposed", () => {
  it("moves between fields with the up and down arrows, extending with shift", () => {
    const start = { anchor: at(1, 1), focus: at(1, 1) };

    expect(navigateTransposed(start, key("ArrowDown"), bounds)).toEqual({
      anchor: at(1, 2),
      focus: at(1, 2),
    });
    expect(navigateTransposed(start, key("ArrowUp", true), bounds)).toEqual({
      anchor: at(1, 1),
      focus: at(1, 0),
    });
    expect(navigateTransposed(start, key("ArrowDown", false, true), bounds)?.focus).toEqual(
      at(1, 3),
    );
    expect(navigateTransposed(start, key("Home"), bounds)?.focus).toEqual(at(1, 0));
    expect(navigateTransposed(start, key("End"), bounds)?.focus).toEqual(at(1, 3));
  });

  it("goes to the previous or next row with the left and right arrows, keeping the field", () => {
    const start = { anchor: at(1, 0), focus: at(1, 2) };

    expect(navigateTransposed(start, key("ArrowRight"), bounds)).toEqual({
      anchor: at(2, 2),
      focus: at(2, 2),
    });
    expect(navigateTransposed(start, key("ArrowLeft", true), bounds)).toEqual({
      anchor: at(0, 2),
      focus: at(0, 2),
    });
    expect(
      navigateTransposed({ anchor: at(2, 0), focus: at(2, 0) }, key("ArrowRight"), bounds),
    ).toEqual({ anchor: at(2, 0), focus: at(2, 0) });
  });

  it("starts at the first field of the first row, and ignores other keys", () => {
    expect(navigateTransposed(null, key("ArrowDown"), bounds)?.focus).toEqual(at(0, 1));
    expect(navigateTransposed(null, key("x"), bounds)).toBeUndefined();
    expect(navigateTransposed(null, key("ArrowDown"), { ...bounds, rows: 0 })).toBeUndefined();
  });
});

describe("transposedTsv", () => {
  it("copies each field as its name and value", () => {
    const row = ["1", "ada", 'say "hi"'];

    expect(transposedTsv(row, ["id", "name", "note"], [2, 1], (v) => v)).toBe(
      'note\t"say ""hi"""\nname\tada',
    );
  });
});
