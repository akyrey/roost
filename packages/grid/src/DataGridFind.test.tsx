import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { DataGrid } from "./DataGrid";
import { type TestColumn, type TestValue, testCells } from "./testAdapter";

const columns: TestColumn[] = [
  { name: "id", kind: "integer" },
  { name: "name", kind: "text" },
];
const rows: TestValue[][] = Array.from({ length: 100 }, (_, i) => [
  String(i + 1),
  i % 40 === 0 ? `Ada ${String(i)}` : `row ${String(i)}`,
]);

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(100 * 24 + 24);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function openFind() {
  fireEvent.keyDown(screen.getByRole("grid"), { key: "f", ctrlKey: true });
  return screen.getByRole("search", { name: "Find in grid" });
}

describe("DataGrid find", () => {
  it("opens with ⌘F, counts matches in this page and steps through them", async () => {
    const onFindResult = vi.fn();
    const scrollTo = vi.fn<(options: ScrollToOptions) => void>();
    const original = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTo");
    Object.defineProperty(Element.prototype, "scrollTo", { value: scrollTo, configurable: true });
    onTestFinished(() => {
      if (original) Object.defineProperty(Element.prototype, "scrollTo", original);
      else Reflect.deleteProperty(Element.prototype, "scrollTo");
    });
    render(
      <DataGrid columns={columns} rows={rows} cells={testCells} onFindResult={onFindResult} />,
    );

    const bar = openFind();
    const input = within(bar).getByRole("searchbox", { name: "Find" });
    expect(input).toHaveFocus();
    await userEvent.type(input, "ada");

    expect(within(bar).getByText("1 of 3 in this page")).toBeInTheDocument();
    expect(onFindResult).toHaveBeenLastCalledWith({ matches: 3, current: 0, error: null });
    await userEvent.keyboard("{Enter}{Enter}");
    expect(within(bar).getByText("3 of 3 in this page")).toBeInTheDocument();
    // Row 81 ("Ada 80") is far below: the grid scrolls to it.
    const tops = scrollTo.mock.calls.map(([options]) => options.top ?? 0);
    expect(Math.max(...tops)).toBeGreaterThan(80 * 24 - 400);
    await userEvent.keyboard("{Enter}");
    expect(within(bar).getByText("1 of 3 in this page")).toBeInTheDocument();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    expect(within(bar).getByText("3 of 3 in this page")).toBeInTheDocument();
    expect(onFindResult).toHaveBeenLastCalledWith({ matches: 3, current: 2, error: null });
  });

  it("selects the current match and marks the others", async () => {
    render(<DataGrid columns={columns} rows={rows} cells={testCells} />);

    await userEvent.type(within(openFind()).getByRole("searchbox", { name: "Find" }), "ada");

    const current = screen.getByText("Ada 0").closest('[role="gridcell"]');
    expect(current).toHaveAttribute("aria-selected", "true");
    expect(current).toHaveAttribute("data-match", "current");
  });

  it("matches case and regular expressions, and shows an invalid one's error", async () => {
    const onFindResult = vi.fn();
    render(
      <DataGrid columns={columns} rows={rows} cells={testCells} onFindResult={onFindResult} />,
    );
    const bar = openFind();
    const input = within(bar).getByRole("searchbox", { name: "Find" });

    await userEvent.type(input, "ada");
    await userEvent.click(within(bar).getByRole("button", { name: "Match case" }));
    expect(within(bar).getByText("No matches in this page")).toBeInTheDocument();

    await userEvent.click(within(bar).getByRole("button", { name: "Regular expression" }));
    await userEvent.clear(input);
    await userEvent.type(input, "^row 1[[0-9]$");
    expect(within(bar).getByText("1 of 10 in this page")).toBeInTheDocument();

    await userEvent.type(input, "(");
    expect(within(bar).getByRole("alert")).toHaveTextContent(/./);
    const last = onFindResult.mock.lastCall?.[0] as { error: unknown } | undefined;
    expect(last).toMatchObject({ matches: 0, current: null });
    expect(typeof last?.error).toBe("string");
  });

  it("closes with Escape and gives focus back to the grid", async () => {
    render(<DataGrid columns={columns} rows={rows} cells={testCells} />);

    openFind();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("search", { name: "Find in grid" })).toBeNull();
    expect(screen.getByRole("grid")).toHaveFocus();
  });

  it("follows a query the app sets", () => {
    const { rerender } = render(<DataGrid columns={columns} rows={rows} cells={testCells} />);

    rerender(
      <DataGrid
        columns={columns}
        rows={rows}
        cells={testCells}
        find={{ query: "row 9", regex: false, caseSensitive: false }}
      />,
    );

    const bar = screen.getByRole("search", { name: "Find in grid" });
    expect(within(bar).getByRole("searchbox", { name: "Find" })).toHaveValue("row 9");
    expect(within(bar).getByText("1 of 11 in this page")).toBeInTheDocument();
  });
});
