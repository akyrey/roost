import { useLayoutEffect, useRef, useState } from "react";

import { EMPTY_LAYOUT, type GridLayout } from "./layout";

export type LayoutUpdate = (change: (current: GridLayout) => GridLayout) => void;

/** The grid's layout: the app's when it passes one (controlled), else the grid's own. Changes go
 * through `update`, which reports them to the app either way. */
export function useLayout(
  controlled: GridLayout | undefined,
  onLayoutChange: ((layout: GridLayout) => void) | undefined,
): [GridLayout, LayoutUpdate] {
  const [own, setOwn] = useState<GridLayout>(EMPTY_LAYOUT);
  const layout = controlled ?? own;
  // A resize sends many changes before the app re-renders; each builds on the last.
  const latest = useRef(layout);
  const report = useRef(onLayoutChange);
  // Synced before any event can run, so `update` always starts from what is shown.
  useLayoutEffect(() => {
    latest.current = layout;
    report.current = onLayoutChange;
  });
  const isControlled = controlled !== undefined;

  const update: LayoutUpdate = (change) => {
    const next = change(latest.current);
    if (next === latest.current) return;
    latest.current = next;
    if (!isControlled) setOwn(next);
    report.current?.(next);
  };
  return [layout, update];
}
