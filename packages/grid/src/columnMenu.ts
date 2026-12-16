/** The items of a column header's menu, and the column items a cell's menu shares. */
import type { ContextMenuItem } from "@roost/ui";

import { type GridLayout, freezeThrough, hideColumn, moveColumn, orderOf, showAll } from "./layout";
import type { LayoutUpdate } from "./useLayout";

type ColumnContext = {
  /** The column the menu is for. */
  name: string;
  /** Every column name, by source index. */
  names: readonly string[];
  layout: GridLayout;
  update: LayoutUpdate;
};

/** Freeze through this column (or unfreeze) and hide it: on a header's and a cell's menu. */
export function columnItems({ name, names, layout, update }: ColumnContext): ContextMenuItem[] {
  const hidden = new Set(layout.hidden);
  const shown = names.filter((n) => !hidden.has(n)).length;
  const items: ContextMenuItem[] = [
    {
      label: "Freeze through this column",
      onSelect: () => {
        update((current) => freezeThrough(current, name));
      },
    },
  ];
  if (layout.frozen !== null && names.includes(layout.frozen)) {
    items.push({
      label: "Unfreeze columns",
      onSelect: () => {
        update((current) => freezeThrough(current, null));
      },
    });
  }
  // The last shown column stays, or the grid would be empty.
  if (shown > 1) {
    items.push({
      label: "Hide column",
      onSelect: () => {
        update((current) => hideColumn(current, name));
      },
    });
  }
  return items;
}

/** A header's menu: move left or right among the shown columns, the column items, show all. */
export function headerItems(context: ColumnContext): ContextMenuItem[] {
  const { name, names, layout, update } = context;
  const hidden = new Set(layout.hidden);
  const shown = orderOf(names, layout).filter((n) => !hidden.has(n));
  const at = shown.indexOf(name);
  const before = shown[at - 1];
  const after = shown[at + 1];
  const move = (target: string): ContextMenuItem["onSelect"] => {
    return () => {
      update((current) => moveColumn(current, names, name, target));
    };
  };
  const items: ContextMenuItem[] = [];
  if (before !== undefined) items.push({ label: "Move left", onSelect: move(before) });
  if (after !== undefined) items.push({ label: "Move right", onSelect: move(after) });
  items.push(...columnItems(context));
  if (layout.hidden.some((n) => names.includes(n))) {
    items.push({
      label: "Show all columns",
      onSelect: () => {
        update(showAll);
      },
    });
  }
  return items;
}
