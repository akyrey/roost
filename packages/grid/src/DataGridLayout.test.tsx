import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { ColumnPicker } from "./ColumnPicker";
import { DataGrid } from "./DataGrid";
import { EMPTY_LAYOUT, type GridLayout } from "./layout";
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
const names = columns.map((c) => c.name);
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

const headers = () =>
  screen
    .getAllByRole("columnheader")
    .map((h) => h.getAttribute("aria-label") ?? h.textContent)
    .filter((name) => name !== "#");

/** The cell at a display position. */
const cell = (row: number, col: number) =>
  screen.getAllByRole("row")[row + 1]?.querySelector(`[aria-colindex="${col + 2}"]`) as HTMLElement;

const openHeaderMenu = (name: string) => {
  fireEvent.contextMenu(screen.getByRole("columnheader", { name }), { clientX: 5, clientY: 5 });
  return screen.getByRole("menu", { name: `Column ${name}` });
};

/** A grid whose layout lives in the test, as an app keeps it. */
function Controlled({
  initial = EMPTY_LAYOUT,
  onLayoutChange,
  onSelectionChange,
}: {
  initial?: GridLayout;
  onLayoutChange?: (layout: GridLayout) => void;
  onSelectionChange?: Parameters<typeof DataGrid<TestValue, TestColumn>>[0]["onSelectionChange"];
}) {
  const [layout, setLayout] = useState(initial);
  return (
    <>
      <ColumnPicker
        names={names}
        layout={layout}
        onLayoutChange={(next) => {
          setLayout(next);
          onLayoutChange?.(next);
        }}
      />
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        layout={layout}
        onLayoutChange={(next) => {
          setLayout(next);
          onLayoutChange?.(next);
        }}
        onSelectionChange={onSelectionChange}
      />
    </>
  );
}

describe("DataGrid layout", () => {
  it("shows the columns in the layout's order without the hidden ones", () => {
    render(
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        layout={{ ...EMPTY_LAYOUT, order: ["email"], hidden: ["id"], widths: { name: 150 } }}
      />,
    );

    expect(headers()).toEqual(["email", "name"]);
    expect(cell(0, 0)).toHaveTextContent("ada@x");
    expect(screen.getByRole("columnheader", { name: "name" }).style.width).toBe("150px");
  });

  it("reports a resize as a new layout", () => {
    const onLayoutChange = vi.fn();
    render(<Controlled onLayoutChange={onLayoutChange} />);

    fireEvent.pointerDown(screen.getByRole("separator", { name: "Resize name" }), {
      clientX: 100,
    });
    fireEvent.pointerMove(window, { clientX: 300 });
    fireEvent.pointerUp(window);

    const last = onLayoutChange.mock.lastCall?.[0] as GridLayout;
    expect(last.widths.name).toBeGreaterThan(150);
  });

  it("keeps its own layout when the app passes none", () => {
    render(<DataGrid columns={columns} rows={rows} cells={testCells} />);

    fireEvent.click(within(openHeaderMenu("id")).getByRole("menuitem", { name: "Hide column" }));
    expect(headers()).toEqual(["name", "email"]);

    fireEvent.click(
      within(openHeaderMenu("name")).getByRole("menuitem", { name: "Show all columns" }),
    );
    expect(headers()).toEqual(["id", "name", "email"]);
  });

  it("moves a column from its header's menu", () => {
    render(<Controlled />);

    fireEvent.click(within(openHeaderMenu("id")).getByRole("menuitem", { name: "Move right" }));
    expect(headers()).toEqual(["name", "id", "email"]);
    fireEvent.click(within(openHeaderMenu("email")).getByRole("menuitem", { name: "Move left" }));
    expect(headers()).toEqual(["name", "email", "id"]);

    const first = openHeaderMenu("name");
    expect(within(first).queryByRole("menuitem", { name: "Move left" })).toBeNull();
  });

  it("moves a column by dragging its header onto another", () => {
    render(<Controlled />);
    const data = new Map<string, string>();
    const dataTransfer = {
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? "",
      get types() {
        return [...data.keys()];
      },
      effectAllowed: "",
    };

    const email = screen.getByRole("columnheader", { name: "email" });
    fireEvent.dragStart(within(email).getByText("email"), { dataTransfer });
    fireEvent.dragOver(screen.getByRole("columnheader", { name: "id" }), { dataTransfer });
    fireEvent.drop(screen.getByRole("columnheader", { name: "id" }), { dataTransfer });

    expect(headers()).toEqual(["email", "id", "name"]);
  });

  it("freezes the columns through one, keeping them in a sticky group", () => {
    const onLayoutChange = vi.fn();
    render(<Controlled onLayoutChange={onLayoutChange} />);

    fireEvent.click(
      within(openHeaderMenu("name")).getByRole("menuitem", { name: "Freeze through this column" }),
    );

    expect(onLayoutChange).toHaveBeenLastCalledWith(expect.objectContaining({ frozen: "name" }));
    const group = screen.getAllByRole("row")[1]?.querySelector("[data-frozen-group]");
    expect(group).toHaveStyle({ position: "sticky" });
    expect(within(group as HTMLElement).getByText("ada")).toBeInTheDocument();
    expect(within(group as HTMLElement).queryByText("ada@x")).toBeNull();

    fireEvent.click(
      within(openHeaderMenu("id")).getByRole("menuitem", { name: "Unfreeze columns" }),
    );
    expect(onLayoutChange).toHaveBeenLastCalledWith(expect.objectContaining({ frozen: null }));
  });

  it("reports the selection in source columns, in display order, and copies only those", () => {
    const onSelectionChange = vi.fn();
    render(
      <Controlled
        initial={{ ...EMPTY_LAYOUT, order: ["email", "id"], hidden: ["name"] }}
        onSelectionChange={onSelectionChange}
      />,
    );

    fireEvent.keyDown(screen.getByRole("grid"), { key: "a", ctrlKey: true });
    expect(onSelectionChange).toHaveBeenLastCalledWith({ top: 0, bottom: 1, columns: [2, 0] });
    fireEvent.keyDown(screen.getByRole("grid"), { key: "c", ctrlKey: true });
    expect(clipboardWrite).toHaveBeenCalledWith("ada@x\t1\ngrace@x\t2");
  });

  it("hands the app source columns for a cell it activates", () => {
    const onActivate = vi.fn();
    render(
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        layout={{ ...EMPTY_LAYOUT, order: ["email"] }}
        onActivate={onActivate}
      />,
    );

    fireEvent.doubleClick(cell(1, 0));
    expect(onActivate).toHaveBeenCalledWith({ row: 1, col: 2 });
  });
});

describe("DataGrid layout with editing", () => {
  it("edits a moved, frozen cell and commits it at its source column", async () => {
    const onCommit = vi.fn();
    const kind = vi.fn(() => "text" as const);
    render(
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        layout={{ ...EMPTY_LAYOUT, order: ["email"], frozen: "email" }}
        edit={{
          mark: () => ({
            inserted: false,
            deleted: false,
            edited: [],
            originals: {},
            failed: false,
          }),
          kind,
          initialText: (pos) => rows[pos.row]?.[pos.col] ?? "",
          parse: (_pos, text) => ({ value: text }),
          hint: () => undefined,
          onCommit,
          onToggle: vi.fn(),
          onEditLong: vi.fn(),
          onSetNull: vi.fn(),
          onDeleteRows: vi.fn(),
        }}
      />,
    );

    fireEvent.doubleClick(cell(0, 0));
    const input = screen.getByRole("textbox", { name: "Edit email" });
    expect(input).toHaveValue("ada@x");
    await userEvent.clear(input);
    await userEvent.type(input, "new@x{Enter}");

    expect(kind).toHaveBeenCalledWith({ row: 0, col: 2 });
    expect(onCommit).toHaveBeenCalledWith({ row: 0, col: 2 }, "new@x");
  });
});

describe("ColumnPicker", () => {
  it("lists every column with a checkbox, filtering as you type", async () => {
    render(<Controlled initial={{ ...EMPTY_LAYOUT, hidden: ["email"] }} />);

    await userEvent.click(screen.getByRole("button", { name: "Columns (1 hidden)" }));
    const picker = screen.getByRole("dialog", { name: "Columns" });
    expect(within(picker).getByRole("searchbox", { name: "Find a column" })).toHaveFocus();
    expect(within(picker).getByRole("checkbox", { name: "email" })).not.toBeChecked();

    await userEvent.type(within(picker).getByRole("searchbox"), "NA");
    expect(
      within(picker)
        .getAllByRole("checkbox")
        .map((c) => c.getAttribute("name")),
    ).toEqual(["name"]);
  });

  it("hides and shows columns, and shows all", async () => {
    render(<Controlled />);

    await userEvent.click(screen.getByRole("button", { name: "Columns" }));
    const picker = screen.getByRole("dialog", { name: "Columns" });
    await userEvent.click(within(picker).getByRole("checkbox", { name: "id" }));
    await userEvent.click(within(picker).getByRole("checkbox", { name: "name" }));
    expect(headers()).toEqual(["email"]);
    // The last shown column cannot be hidden.
    expect(within(picker).getByRole("checkbox", { name: "email" })).toBeDisabled();

    await userEvent.click(within(picker).getByRole("button", { name: "Show all" }));
    expect(headers()).toEqual(["id", "name", "email"]);
  });

  it("closes on Escape and on an outside click", async () => {
    render(<Controlled />);

    await userEvent.click(screen.getByRole("button", { name: "Columns" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Columns" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Columns" }));
    await userEvent.click(document.body);
    expect(screen.queryByRole("dialog", { name: "Columns" })).toBeNull();
  });
});
