/** A grid's column layout: widths, order, hidden columns and frozen columns, all keyed by column
 * name so an app can keep a layout per table and reapply it to a later result. Pure; every
 * function returns a new layout (or the same one when nothing changes). */
import { MIN_WIDTH } from "./widths";

export type GridLayout = {
  /** Widths set by resizing; other columns are sized from their content. */
  widths: Readonly<Record<string, number>>;
  /** Display order. Columns not listed follow, in source order; unknown names are ignored. */
  order: readonly string[];
  hidden: readonly string[];
  /** The last frozen column: every shown column up to it in display order stays in view. */
  frozen: string | null;
};

export const EMPTY_LAYOUT: GridLayout = { widths: {}, order: [], hidden: [], frozen: null };

/** Every column name in display order, hidden ones included. */
export function orderOf(names: readonly string[], layout: GridLayout): string[] {
  const known = new Set(names);
  const listed = layout.order.filter((name, index) => {
    return known.has(name) && layout.order.indexOf(name) === index;
  });
  const placed = new Set(listed);
  return [...listed, ...names.filter((name) => !placed.has(name))];
}

/** The source indexes of the shown columns, in display order. */
export function displayColumns(names: readonly string[], layout: GridLayout): number[] {
  const hidden = new Set(layout.hidden);
  const sourceIndex = new Map(names.map((name, index) => [name, index]));
  return orderOf(names, layout)
    .filter((name) => !hidden.has(name))
    .map((name) => sourceIndex.get(name) ?? -1);
}

/** How many leading shown columns are frozen. */
export function frozenCount(names: readonly string[], layout: GridLayout): number {
  if (layout.frozen === null) return 0;
  const order = orderOf(names, layout);
  const through = order.indexOf(layout.frozen);
  if (through === -1) return 0;
  const hidden = new Set(layout.hidden);
  return order.slice(0, through + 1).filter((name) => !hidden.has(name)).length;
}

/** Moves `name` to `target`'s place: after it when moving right, before it when moving left. */
export function moveColumn(
  layout: GridLayout,
  names: readonly string[],
  name: string,
  target: string,
): GridLayout {
  const order = orderOf(names, layout);
  const from = order.indexOf(name);
  const to = order.indexOf(target);
  if (from === -1 || to === -1 || from === to) return layout;
  const without = order.filter((n) => n !== name);
  return { ...layout, order: [...without.slice(0, to), name, ...without.slice(to)] };
}

export function hideColumn(layout: GridLayout, name: string): GridLayout {
  if (layout.hidden.includes(name)) return layout;
  return { ...layout, hidden: [...layout.hidden, name] };
}

export function showColumn(layout: GridLayout, name: string): GridLayout {
  if (!layout.hidden.includes(name)) return layout;
  return { ...layout, hidden: layout.hidden.filter((n) => n !== name) };
}

export function showAll(layout: GridLayout): GridLayout {
  return layout.hidden.length === 0 ? layout : { ...layout, hidden: [] };
}

/** Freezes the shown columns through `name`; `null` unfreezes. */
export function freezeThrough(layout: GridLayout, name: string | null): GridLayout {
  return layout.frozen === name ? layout : { ...layout, frozen: name };
}

export function setWidth(layout: GridLayout, name: string, width: number): GridLayout {
  return { ...layout, widths: { ...layout.widths, [name]: Math.max(MIN_WIDTH, width) } };
}

/** Drops names that are not among `names`, for a layout saved against an older result. */
export function pruneLayout(layout: GridLayout, names: readonly string[]): GridLayout {
  const known = new Set(names);
  const widths = Object.entries(layout.widths).filter(([name]) => known.has(name));
  const order = layout.order.filter((name) => known.has(name));
  const hidden = layout.hidden.filter((name) => known.has(name));
  const frozen = layout.frozen !== null && known.has(layout.frozen) ? layout.frozen : null;
  const unchanged =
    widths.length === Object.keys(layout.widths).length &&
    order.length === layout.order.length &&
    hidden.length === layout.hidden.length &&
    frozen === layout.frozen;
  return unchanged ? layout : { widths: Object.fromEntries(widths), order, hidden, frozen };
}
