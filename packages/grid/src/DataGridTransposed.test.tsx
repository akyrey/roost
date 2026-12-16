import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";

import { DataGrid } from "./DataGrid";
import { EMPTY_LAYOUT } from "./layout";
import type { SelectionRange } from "./selection";
import { type TestColumn, type TestValue, testCells } from "./testAdapter";

const clipboardWrite = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
Object.defineProperty(navigator, "clipboard", {
  value: { writeText: clipboardWrite },
  configurable: true,
});

const columns: TestColumn[] = [
  { name: "id", kind: "integer" },
  { name: "name", kind: "text" },
  { name: "email", kind: "text" },
  { name: "secret", kind: "text" },
];
const rows: TestValue[][] = [
  ["1", "ada", "ada@x", "s1"],
  ["2", "grace", null, "s2"],
  ["3", "alan", "alan@x", "s3"],
];
const layout = { ...EMPTY_LAYOUT, order: ["email"], hidden: ["secret"] };

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  clipboardWrite.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function Transposable({
  onSelectionChange,
  onActivate,
}: {
  onSelectionChange?: (selection: SelectionRange | null) => void;
  onActivate?: (cell: { row: number; col: number }) => void;
}) {
  const [transposed, setTransposed] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTransposed(true);
        }}
      >
        Transpose
      </button>
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        layout={layout}
        transposed={transposed}
        onTransposedChange={setTransposed}
        onSelectionChange={onSelectionChange}
        onActivate={onActivate}
      />
    </>
  );
}

const cell = (row: number, col: number) =>
  screen.getAllByRole("row")[row + 1]?.querySelector(`[aria-colindex="${col + 2}"]`) as HTMLElement;

/** The fields as "name=value", in order. */
const fields = () =>
  within(screen.getByRole("grid"))
    .getAllByRole("row")
    .map((row) => {
      const name = within(row).getByRole("rowheader").textContent;
      const value = within(row).getByRole("gridcell").textContent;
      return `${name}=${value}`;
    });

describe("DataGrid transposed", () => {
  it("shows the focused row as a list of the shown fields", () => {
    render(<Transposable />);

    fireEvent.pointerDown(cell(1, 1), { button: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Transpose" }));

    expect(screen.getByRole("grid", { name: "Row 2" })).toHaveFocus();
    expect(screen.getByText("Row 2 of 3")).toBeInTheDocument();
    expect(fields()).toEqual(["email=null", "id=2", "name=grace"]);
  });

  it("moves between fields and rows with the arrow keys and copies names and values", () => {
    const onSelectionChange = vi.fn();
    render(<Transposable onSelectionChange={onSelectionChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Transpose" }));
    const list = screen.getByRole("grid", { name: "Row 1" });

    fireEvent.keyDown(list, { key: "ArrowDown" });
    fireEvent.keyDown(list, { key: "ArrowDown", shiftKey: true });
    expect(onSelectionChange).toHaveBeenLastCalledWith({ top: 0, bottom: 0, columns: [0, 1] });
    fireEvent.keyDown(list, { key: "c", ctrlKey: true });
    expect(clipboardWrite).toHaveBeenCalledWith("id\t1\nname\tada");

    fireEvent.keyDown(list, { key: "ArrowRight" });
    expect(screen.getByRole("grid", { name: "Row 2" })).toBeInTheDocument();
    expect(onSelectionChange).toHaveBeenLastCalledWith({ top: 1, bottom: 1, columns: [1] });
    fireEvent.keyDown(screen.getByRole("grid"), { key: "a", ctrlKey: true });
    expect(onSelectionChange).toHaveBeenLastCalledWith({
      top: 1,
      bottom: 1,
      columns: [2, 0, 1],
    });
  });

  it("steps rows with its buttons and activates a field with Enter", () => {
    const onActivate = vi.fn();
    render(<Transposable onActivate={onActivate} />);
    fireEvent.click(screen.getByRole("button", { name: "Transpose" }));

    fireEvent.click(screen.getByRole("button", { name: "Next row" }));
    fireEvent.click(screen.getByRole("button", { name: "Next row" }));
    expect(screen.getByRole("button", { name: "Next row" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Previous row" }));
    expect(screen.getByText("Row 2 of 3")).toBeInTheDocument();

    fireEvent.pointerDown(within(screen.getByRole("grid")).getByText("grace"));
    fireEvent.keyDown(screen.getByRole("grid"), { key: "Enter" });
    expect(onActivate).toHaveBeenCalledWith({ row: 1, col: 1 });
  });

  it("goes back to the grid with Escape or its button, on the same row", () => {
    render(<Transposable />);
    fireEvent.pointerDown(cell(2, 2), { button: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Transpose" }));

    fireEvent.keyDown(screen.getByRole("grid"), { key: "Escape" });
    expect(screen.queryByText("Row 3 of 3")).toBeNull();
    expect(cell(2, 2)).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("button", { name: "Transpose" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to the grid" }));
    expect(screen.getAllByRole("columnheader").length).toBeGreaterThan(1);
  });
});
