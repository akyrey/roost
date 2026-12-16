import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { OpenTabsList, type OpenTabRow } from "./OpenTabsList";

const prod = { id: "prod", label: "Prod", color: "#ef4444" };
const local = { id: "local", label: "Local" };
const rows: OpenTabRow[] = [
  { id: "1", title: "Query 1", marker: "query", group: prod, dirty: true },
  { id: "2", title: "orders", marker: "data", detail: "shop.orders", group: local },
  { id: "3", title: "users", marker: "table", detail: "public.users", group: prod },
];

function show(overrides: Partial<Parameters<typeof OpenTabsList>[0]> = {}) {
  const props = { onPick: vi.fn(), onClose: vi.fn(), onDismiss: vi.fn(), ...overrides };
  render(<OpenTabsList rows={rows} activeId="1" {...props} />);
  return props;
}

const options = () => screen.getAllByRole("option").map((o) => o.textContent);

describe("OpenTabsList", () => {
  it("lists rows under their group headings, focusing the search", () => {
    show();

    expect(screen.getByRole("searchbox", { name: "Find a tab" })).toHaveFocus();
    const list = screen.getByRole("listbox", { name: "Tabs" });
    expect(
      within(list)
        .getAllByRole("presentation")
        .map((h) => h.textContent),
    ).toEqual(["Prod", "Local"]);
    expect(options()).toEqual([
      expect.stringContaining("Query 1"),
      expect.stringContaining("users"),
      expect.stringContaining("orders"),
    ]);
    expect(screen.getByLabelText("unsaved")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Query 1/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("lists rows without groups in their own order, with no headings", () => {
    const plain: OpenTabRow[] = [
      { id: "a", title: "Users", detail: "api/users.http" },
      { id: "b", title: "Create", detail: "Not saved" },
    ];
    render(
      <OpenTabsList
        rows={plain}
        activeId={null}
        onPick={vi.fn()}
        onClose={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );

    expect(screen.queryAllByRole("presentation")).toHaveLength(0);
    expect(options()).toEqual([
      expect.stringContaining("Users"),
      expect.stringContaining("Create"),
    ]);
  });

  it("shows a marker the app draws itself", () => {
    const marked: OpenTabRow[] = [
      { id: "a", title: "Users", marker: <span className="text-emerald-400">GET</span> },
    ];
    render(
      <OpenTabsList
        rows={marked}
        activeId="a"
        onPick={vi.fn()}
        onClose={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );

    expect(screen.getByText("GET")).toHaveClass("text-emerald-400");
  });

  it("searches titles, details, group names and keywords", async () => {
    const withKeywords = [...rows, { id: "4", title: "Query 2", keywords: ["shop_admin"] }];
    render(
      <OpenTabsList
        rows={withKeywords}
        activeId={null}
        onPick={vi.fn()}
        onClose={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );
    const search = screen.getByRole("searchbox");

    await userEvent.type(search, "shop");
    expect(options()).toEqual([
      expect.stringContaining("orders"),
      expect.stringContaining("Query 2"),
    ]);
    await userEvent.clear(search);
    await userEvent.type(search, "PROD");
    expect(options()).toHaveLength(2);
    await userEvent.type(search, "zzz");
    expect(screen.getByText("No tab matches")).toBeInTheDocument();
  });

  it("picks with the arrow keys and Enter, in the order shown", async () => {
    const { onPick } = show();

    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onPick).toHaveBeenCalledWith("3");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{Enter}");
    expect(onPick).toHaveBeenLastCalledWith("2");
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{Enter}");
    expect(onPick).toHaveBeenLastCalledWith("1");
  });

  it("picks the first match after a search", async () => {
    const { onPick } = show();

    await userEvent.type(screen.getByRole("searchbox"), "ord");
    expect(screen.queryByRole("option", { name: /users/ })).toBeNull();
    await userEvent.keyboard("{Enter}");

    expect(onPick).toHaveBeenCalledWith("2");
  });

  it("picks a row by clicking it", async () => {
    const { onPick } = show();

    await userEvent.click(screen.getByRole("button", { name: /^table\s*users/ }));
    expect(onPick).toHaveBeenCalledWith("3");
  });

  it("dismisses with Escape without letting the key reach the app", () => {
    const outer = vi.fn();
    const onDismiss = vi.fn();
    render(
      <div onKeyDown={outer}>
        <OpenTabsList
          rows={rows}
          activeId="1"
          onPick={vi.fn()}
          onClose={vi.fn()}
          onDismiss={onDismiss}
        />
      </div>,
    );

    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });

    expect(onDismiss).toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
  });

  it("closes a row and dismisses on an outside click", async () => {
    const { onClose, onDismiss } = show();

    await userEvent.click(screen.getByRole("button", { name: "Close orders" }));
    expect(onClose).toHaveBeenCalledWith("2");
    expect(onDismiss).not.toHaveBeenCalled();
    await userEvent.click(document.body);
    expect(onDismiss).toHaveBeenCalled();
  });
});
