import { fireEvent, render, screen, within } from "@testing-library/react";

import { DataGrid } from "./DataGrid";
import { EMPTY_LAYOUT } from "./layout";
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
];
const rows: TestValue[][] = [
  ["1", "ada", "ada@x"],
  ["2", "grace", "grace@x"],
];

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  clipboardWrite.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const cell = (row: number, col: number) =>
  screen.getAllByRole("row")[row + 1]?.querySelector(`[aria-colindex="${col + 2}"]`) as HTMLElement;

const menuItems = () =>
  within(screen.getByRole("menu", { name: "Cell actions" }))
    .getAllByRole("menuitem")
    .map((item) => item.textContent);

describe("DataGrid cell menu", () => {
  it("selects the cell and lists the grid's items, then the app's for its source cell", () => {
    const onFilter = vi.fn();
    const cellMenu = vi.fn(() => [{ label: "Filter by this value", onSelect: onFilter }]);
    render(
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        layout={{ ...EMPTY_LAYOUT, order: ["email"] }}
        cellMenu={cellMenu}
      />,
    );

    fireEvent.contextMenu(cell(1, 0), { clientX: 10, clientY: 10 });

    expect(cell(1, 0)).toHaveAttribute("aria-selected", "true");
    expect(cellMenu).toHaveBeenCalledWith({ row: 1, col: 2 });
    expect(menuItems()).toEqual([
      "Copy",
      "Show this row as a list",
      "Freeze through this column",
      "Hide column",
      "Filter by this value",
    ]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Filter by this value" }));
    expect(onFilter).toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("keeps a selection the cell is in, and copies all of it", () => {
    render(<DataGrid columns={columns} rows={rows} cells={testCells} />);

    fireEvent.pointerDown(cell(0, 0), { button: 0 });
    fireEvent.pointerDown(cell(1, 1), { button: 0, shiftKey: true });
    fireEvent.contextMenu(cell(1, 0));
    fireEvent.click(screen.getByRole("menuitem", { name: "Copy" }));

    expect(clipboardWrite).toHaveBeenCalledWith("1\tada\n2\tgrace");
  });

  it("hides the cell's column and freezes through it", () => {
    const onLayoutChange = vi.fn();
    render(
      <DataGrid columns={columns} rows={rows} cells={testCells} onLayoutChange={onLayoutChange} />,
    );

    fireEvent.contextMenu(cell(0, 1));
    fireEvent.click(screen.getByRole("menuitem", { name: "Freeze through this column" }));
    expect(onLayoutChange).toHaveBeenLastCalledWith(expect.objectContaining({ frozen: "name" }));

    fireEvent.contextMenu(cell(0, 1));
    expect(menuItems()).toContain("Unfreeze columns");
    fireEvent.click(screen.getByRole("menuitem", { name: "Hide column" }));
    expect(screen.queryByRole("columnheader", { name: "name" })).toBeNull();
  });

  it("shows the row as a list, where the menu has no column layout items", () => {
    const onTransposedChange = vi.fn();
    render(
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        onTransposedChange={onTransposedChange}
      />,
    );

    fireEvent.contextMenu(cell(1, 2));
    fireEvent.click(screen.getByRole("menuitem", { name: "Show this row as a list" }));

    expect(onTransposedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("grid", { name: "Row 2" })).toBeInTheDocument();
    fireEvent.contextMenu(within(screen.getByRole("grid")).getByText("grace@x"));
    expect(menuItems()).toEqual(["Copy", "Back to the grid"]);
  });

  it("opens for the focused cell with the context menu key", () => {
    const cellMenu = vi.fn(() => []);
    render(<DataGrid columns={columns} rows={rows} cells={testCells} cellMenu={cellMenu} />);

    fireEvent.pointerDown(cell(0, 2), { button: 0 });
    fireEvent.keyDown(screen.getByRole("grid"), { key: "F10", shiftKey: true });

    expect(cellMenu).toHaveBeenCalledWith({ row: 0, col: 2 });
    expect(screen.getByRole("menu", { name: "Cell actions" })).toBeInTheDocument();
  });
});
