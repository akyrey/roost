import {
  EMPTY_LAYOUT,
  type GridLayout,
  displayColumns,
  freezeThrough,
  frozenCount,
  hideColumn,
  moveColumn,
  orderOf,
  pruneLayout,
  setWidth,
  showAll,
  showColumn,
} from "./layout";

const names = ["id", "name", "email", "age"];
const layout = (overrides: Partial<GridLayout> = {}): GridLayout => ({
  ...EMPTY_LAYOUT,
  ...overrides,
});

describe("grid layout", () => {
  it("shows every column in source order by default", () => {
    expect(displayColumns(names, EMPTY_LAYOUT)).toEqual([0, 1, 2, 3]);
    expect(frozenCount(names, EMPTY_LAYOUT)).toBe(0);
  });

  it("puts ordered columns first and the rest after them in source order", () => {
    const ordered = layout({ order: ["email", "gone", "id"] });

    expect(orderOf(names, ordered)).toEqual(["email", "id", "name", "age"]);
    expect(displayColumns(names, ordered)).toEqual([2, 0, 1, 3]);
  });

  it("leaves hidden columns out of the display", () => {
    const hidden = hideColumn(layout({ order: ["age"] }), "id");

    expect(hidden.hidden).toEqual(["id"]);
    expect(displayColumns(names, hidden)).toEqual([3, 1, 2]);
    expect(showColumn(hidden, "id").hidden).toEqual([]);
    expect(hideColumn(hidden, "id")).toBe(hidden);
  });

  it("shows every column again with showAll", () => {
    const hidden = hideColumn(hideColumn(EMPTY_LAYOUT, "id"), "age");

    expect(displayColumns(names, showAll(hidden))).toEqual([0, 1, 2, 3]);
  });

  it("moves a column to another's place, left or right", () => {
    const right = moveColumn(EMPTY_LAYOUT, names, "id", "email");
    expect(orderOf(names, right)).toEqual(["name", "email", "id", "age"]);

    const left = moveColumn(right, names, "age", "name");
    expect(orderOf(names, left)).toEqual(["age", "name", "email", "id"]);

    expect(moveColumn(left, names, "age", "age")).toBe(left);
    expect(moveColumn(left, names, "nope", "age")).toBe(left);
  });

  it("freezes the visible columns through a named one, in display order", () => {
    const frozen = freezeThrough(layout({ order: ["email"] }), "name");

    expect(frozen.frozen).toBe("name");
    // Display order: email, id, name, age.
    expect(frozenCount(names, frozen)).toBe(3);
    expect(frozenCount(names, hideColumn(frozen, "id"))).toBe(2);
    expect(frozenCount(names, freezeThrough(frozen, null))).toBe(0);
  });

  it("freezes the columns before a hidden frozen column", () => {
    const frozen = hideColumn(freezeThrough(EMPTY_LAYOUT, "email"), "email");

    expect(frozenCount(names, frozen)).toBe(2);
  });

  it("freezes nothing for a column that is not in the result", () => {
    expect(frozenCount(names, freezeThrough(EMPTY_LAYOUT, "gone"))).toBe(0);
  });

  it("sets a width, never below the minimum", () => {
    expect(setWidth(EMPTY_LAYOUT, "id", 120).widths).toEqual({ id: 120 });
    expect(setWidth(EMPTY_LAYOUT, "id", 3).widths).toEqual({ id: 56 });
  });

  it("prunes names that are not columns any more", () => {
    const stale = layout({
      widths: { id: 90, gone: 40 },
      order: ["gone", "age"],
      hidden: ["gone", "name"],
      frozen: "gone",
    });

    expect(pruneLayout(stale, names)).toEqual({
      widths: { id: 90 },
      order: ["age"],
      hidden: ["name"],
      frozen: null,
    });
    const clean = layout({ hidden: ["id"], frozen: "age" });
    expect(pruneLayout(clean, names)).toBe(clean);
  });

  it("never changes the layout it is given", () => {
    const original = layout({ order: ["age"], hidden: ["id"] });
    const frozenCopy = structuredClone(original);

    moveColumn(original, names, "name", "age");
    hideColumn(original, "name");
    showAll(original);
    setWidth(original, "id", 200);

    expect(original).toEqual(frozenCopy);
  });
});
