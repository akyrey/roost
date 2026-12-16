import { fireEvent, render, screen } from "@testing-library/react";

import { DataGrid } from "./DataGrid";
import { EMPTY_LAYOUT } from "./layout";
import { type TestColumn, type TestValue, testCells } from "./testAdapter";

const columns: TestColumn[] = [
  { name: "id", kind: "integer" },
  { name: "name", kind: "text" },
  { name: "score", kind: "integer" },
];
const rows: TestValue[][] = [
  ["1", "ada", "10"],
  ["2", "grace", null],
  ["3", null, "32"],
];

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const cell = (row: number, col: number) =>
  screen.getAllByRole("row")[row + 1]?.querySelector(`[aria-colindex="${col + 2}"]`) as HTMLElement;

describe("DataGrid selection summary", () => {
  it("reports the summary of the selected cells, and null when cleared", () => {
    const onSelectionSummary = vi.fn();
    render(
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        layout={{ ...EMPTY_LAYOUT, hidden: ["name"] }}
        onSelectionSummary={onSelectionSummary}
      />,
    );

    // Display column 1 is "score"; select id and score of every row.
    fireEvent.pointerDown(cell(0, 0), { button: 0 });
    fireEvent.pointerDown(cell(2, 1), { button: 0, shiftKey: true });
    expect(onSelectionSummary).toHaveBeenLastCalledWith({
      count: 5,
      nulls: 1,
      numbers: { sum: "48", average: "9.6", min: "1", max: "32", approximate: false },
      capped: false,
    });

    fireEvent.keyDown(screen.getByRole("grid"), { key: "Escape" });
    expect(onSelectionSummary).toHaveBeenLastCalledWith(null);
  });

  it("counts only when a selected value is not a number", () => {
    const onSelectionSummary = vi.fn();
    render(
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        onSelectionSummary={onSelectionSummary}
      />,
    );

    fireEvent.keyDown(screen.getByRole("grid"), { key: "a", ctrlKey: true });
    expect(onSelectionSummary).toHaveBeenLastCalledWith(
      expect.objectContaining({ count: 7, nulls: 2, numbers: null }),
    );
  });
});
