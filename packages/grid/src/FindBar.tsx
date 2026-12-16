import { NO_TEXT_SUBSTITUTION } from "@roost/ui";
import { useEffect, useRef } from "react";

import type { FindState } from "./useFind";

type Props = {
  find: FindState;
  /** Escape closes the bar and gives focus back to the grid. */
  onClose: () => void;
};

const TOGGLE =
  "rounded px-1.5 font-mono text-[11px] aria-pressed:bg-sky-800 aria-pressed:text-sky-100";

/** "3 of 41 in this page", or why nothing matches. */
function status({ report, query }: FindState): string {
  if (report.error !== null || query.query === "") return "";
  if (report.current === null) return "No matches in this page";
  return `${String(report.current + 1)} of ${String(report.matches)} in this page`;
}

/** The bar over the grid: the query, case and regex toggles, the count, previous and next. */
export function FindBar({ find, onClose }: Props) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [find.focusTick]);
  const { query, report } = find;
  return (
    <div
      role="search"
      aria-label="Find in grid"
      className="absolute top-7 right-4 z-40 flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs shadow-lg"
    >
      <input
        ref={input}
        type="search"
        aria-label="Find"
        placeholder="Find…"
        aria-invalid={report.error !== null}
        {...NO_TEXT_SUBSTITUTION}
        className="w-48 rounded bg-zinc-800 px-2 py-0.5 text-zinc-100 aria-invalid:outline aria-invalid:outline-1 aria-invalid:outline-rose-500"
        value={query.query}
        onChange={(e) => {
          find.setQuery({ ...query, query: e.target.value });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            find.step(e.shiftKey ? -1 : 1);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }
        }}
      />
      <button
        type="button"
        aria-label="Match case"
        title="Match case"
        aria-pressed={query.caseSensitive}
        className={TOGGLE}
        onClick={() => {
          find.setQuery({ ...query, caseSensitive: !query.caseSensitive });
        }}
      >
        Aa
      </button>
      <button
        type="button"
        aria-label="Regular expression"
        title="Regular expression"
        aria-pressed={query.regex}
        className={TOGGLE}
        onClick={() => {
          find.setQuery({ ...query, regex: !query.regex });
        }}
      >
        .*
      </button>
      {report.error !== null ? (
        <span role="alert" className="max-w-48 truncate text-rose-300" title={report.error}>
          {report.error}
        </span>
      ) : (
        <span aria-live="polite" className="min-w-28 text-zinc-400">
          {status(find)}
        </span>
      )}
      <button
        type="button"
        aria-label="Previous match"
        title="Previous match (⇧↩)"
        disabled={report.current === null}
        className="px-1 text-zinc-300 disabled:text-zinc-600"
        onClick={() => {
          find.step(-1);
        }}
      >
        ↑
      </button>
      <button
        type="button"
        aria-label="Next match"
        title="Next match (↩)"
        disabled={report.current === null}
        className="px-1 text-zinc-300 disabled:text-zinc-600"
        onClick={() => {
          find.step(1);
        }}
      >
        ↓
      </button>
      <button
        type="button"
        aria-label="Close find"
        className="px-1 text-zinc-500 hover:text-zinc-200"
        onClick={onClose}
      >
        ✕
      </button>
    </div>
  );
}
