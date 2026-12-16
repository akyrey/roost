import { NO_TEXT_SUBSTITUTION } from "@roost/ui";
import { useEffect, useRef, useState } from "react";

import { type GridLayout, hideColumn, orderOf, showAll, showColumn } from "./layout";

type Props = {
  /** Every column name, by source index. */
  names: readonly string[];
  layout: GridLayout;
  onLayoutChange: (layout: GridLayout) => void;
};

/** A toolbar button listing every column with a checkbox to show or hide it, a search field
 * that filters as you type, and "Show all". The last shown column cannot be hidden. */
export function ColumnPicker({ names, layout, onLayoutChange }: Props) {
  const [open, setOpen] = useState(false);
  const hiddenCount = layout.hidden.filter((name) => names.includes(name)).length;
  const label = hiddenCount > 0 ? `Columns (${String(hiddenCount)} hidden)` : "Columns";
  return (
    <div className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        className="rounded px-2 py-0.5 text-xs text-zinc-300 hover:bg-zinc-800"
        onClick={() => {
          setOpen(!open);
        }}
      >
        {label}
      </button>
      {open && (
        <PickerPanel
          names={names}
          layout={layout}
          onLayoutChange={onLayoutChange}
          onDismiss={() => {
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function PickerPanel({
  names,
  layout,
  onLayoutChange,
  onDismiss,
}: Props & { onDismiss: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const hidden = new Set(layout.hidden);
  const shownCount = names.filter((name) => !hidden.has(name)).length;
  const needle = query.trim().toLowerCase();
  const listed = orderOf(names, layout).filter((name) => name.toLowerCase().includes(needle));

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (!ref.current?.parentElement?.contains(e.target as Node)) onDismiss();
    };
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("mousedown", onPointer);
    };
  }, [onDismiss]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Columns"
      className="absolute top-full left-0 z-40 mt-1 flex w-64 flex-col rounded border border-zinc-700 bg-zinc-900 shadow-lg"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onDismiss();
      }}
    >
      <div className="flex items-center gap-2 p-2">
        <input
          type="search"
          aria-label="Find a column"
          placeholder="Find a column…"
          // The picker opens to search it.
          autoFocus
          {...NO_TEXT_SUBSTITUTION}
          className="min-w-0 flex-1 rounded bg-zinc-800 px-2 py-1 text-sm text-zinc-100"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
        <button
          type="button"
          disabled={hidden.size === 0}
          className="text-xs text-sky-300 hover:text-sky-100 disabled:text-zinc-600"
          onClick={() => {
            onLayoutChange(showAll(layout));
          }}
        >
          Show all
        </button>
      </div>
      <ul className="max-h-72 overflow-y-auto pb-1">
        {listed.length === 0 && (
          <li className="px-3 py-1 text-sm text-zinc-500">No column matches</li>
        )}
        {listed.map((name) => {
          const shown = !hidden.has(name);
          return (
            <li key={name} className="px-3 py-0.5">
              <label className="flex items-center gap-2 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  name={name}
                  checked={shown}
                  disabled={shown && shownCount <= 1}
                  onChange={() => {
                    onLayoutChange(shown ? hideColumn(layout, name) : showColumn(layout, name));
                  }}
                />
                <span className="truncate font-mono text-xs">{name}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
