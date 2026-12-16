/** Every open tab in one list to search, switch to or close: the tab strip may not show them
 * all (Dunlin task 11.25). From Whimbrel's list, made generic, with optional groups. */
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";

import { NO_TEXT_SUBSTITUTION } from "./quotes";

export type OpenTabGroup = { id: string; label: string; color?: string | null };

export type OpenTabRow = {
  id: string;
  title: string;
  /** Shown to the right, e.g. where the tab's content lives. */
  detail?: string | null;
  /** Before the title, e.g. the tab's kind or an HTTP method; the search does not read it. */
  marker?: ReactNode;
  /** Unsaved changes, shown as a dot. */
  dirty?: boolean;
  /** Rows of a group are listed under its heading, in the order the groups first appear. */
  group?: OpenTabGroup;
  /** More text the search matches, beyond the title, detail and group label. */
  keywords?: readonly string[];
};

type Props = {
  rows: readonly OpenTabRow[];
  activeId: string | null;
  onPick: (id: string) => void;
  onClose: (id: string) => void;
  /** Escape or a click outside the list. */
  onDismiss: () => void;
};

function matches(row: OpenTabRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  const haystack = [row.title, row.detail ?? "", row.group?.label ?? "", ...(row.keywords ?? [])];
  return haystack.some((text) => text.toLowerCase().includes(needle));
}

/** The rows in group order, each group's rows together. */
function grouped(rows: readonly OpenTabRow[]): OpenTabRow[] {
  const order: string[] = [];
  for (const row of rows) {
    const id = row.group?.id ?? "";
    if (!order.includes(id)) order.push(id);
  }
  return order.flatMap((id) => rows.filter((row) => (row.group?.id ?? "") === id));
}

/** A popover under the app's "open tabs" button: a search field (focused on open), the rows,
 * arrow keys and Enter to pick, a close button per row. Place it in a `relative` container. */
export function OpenTabsList({ rows, activeId, onPick, onClose, onDismiss }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const shown = grouped(rows.filter((row) => matches(row, query)));

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onDismiss();
    };
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("mousedown", onPointer);
    };
  }, [onDismiss]);

  const onKeyDown = (e: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    const move = moves[e.key];
    if (move !== undefined) {
      e.preventDefault();
      setCursor((c) => Math.min(Math.max(c + move, 0), Math.max(shown.length - 1, 0)));
    } else if (e.key === "Enter") {
      const target = shown[cursor];
      if (target) onPick(target.id);
    } else if (e.key === "Escape") {
      // The list closes; the app's own Escape (cancel, close a dialog) does not run too.
      e.stopPropagation();
      onDismiss();
    }
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Open tabs"
      className="absolute top-full right-0 z-40 mt-1 flex w-[28rem] max-w-[90vw] flex-col rounded border border-zinc-700 bg-zinc-900 shadow-lg"
      onKeyDown={onKeyDown}
    >
      <input
        type="search"
        aria-label="Find a tab"
        placeholder="Find a tab…"
        // The list opens to search it.
        autoFocus
        {...NO_TEXT_SUBSTITUTION}
        className="m-2 rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-sm text-zinc-100 focus:border-sky-600 focus:outline-none"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setCursor(0);
        }}
      />
      <ul role="listbox" aria-label="Tabs" className="max-h-[60vh] overflow-y-auto pb-1">
        {shown.length === 0 && <li className="px-3 py-2 text-sm text-zinc-500">No tab matches</li>}
        {shown.map((row, index) => (
          <Row
            key={row.id}
            row={row}
            heading={row.group && row.group.id !== shown[index - 1]?.group?.id ? row.group : null}
            active={row.id === activeId}
            highlighted={index === cursor}
            onPick={onPick}
            onClose={onClose}
          />
        ))}
      </ul>
    </div>
  );
}

type RowProps = {
  row: OpenTabRow;
  heading: OpenTabGroup | null;
  active: boolean;
  highlighted: boolean;
  onPick: (id: string) => void;
  onClose: (id: string) => void;
};

function Row({ row, heading, active, highlighted, onPick, onClose }: RowProps) {
  return (
    <>
      {heading && (
        <li
          role="presentation"
          className="flex items-center gap-2 px-3 pt-2 pb-0.5 text-xs font-medium text-zinc-400"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: heading.color ?? "transparent" }}
          />
          {heading.label}
        </li>
      )}
      <li
        role="option"
        aria-selected={active}
        className={`flex items-center gap-2 px-3 py-1 text-sm ${highlighted ? "bg-zinc-800" : ""}`}
      >
        <button
          type="button"
          className="flex min-w-0 flex-1 items-baseline gap-2 text-left"
          onClick={() => {
            onPick(row.id);
          }}
        >
          {row.marker !== undefined && row.marker !== null && (
            <span className="w-12 shrink-0 font-mono text-[10px] uppercase text-zinc-500">
              {row.marker}
            </span>
          )}
          <span className={`truncate ${active ? "text-zinc-100" : "text-zinc-300"}`}>
            {row.title}
            {row.dirty && (
              <span aria-label="unsaved" className="ml-1 text-amber-300">
                •
              </span>
            )}
          </span>
          {row.detail && (
            <span className="ml-auto truncate text-xs text-zinc-500">{row.detail}</span>
          )}
        </button>
        <button
          type="button"
          aria-label={`Close ${row.title}`}
          className="text-zinc-500 hover:text-zinc-200"
          onClick={() => {
            onClose(row.id);
          }}
        >
          ✕
        </button>
      </li>
    </>
  );
}
