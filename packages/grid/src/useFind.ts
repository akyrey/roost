import { useEffect, useMemo, useState } from "react";

import { type FindQuery, findMatches } from "./find";
import type { CellPos } from "./selection";

export type FindReport = {
  matches: number;
  /** Index of the current match, or null when nothing matches. */
  current: number | null;
  error: string | null;
};

export type MatchState = "current" | "match" | undefined;

export type FindState = {
  open: boolean;
  query: FindQuery;
  report: FindReport;
  /** Opens the bar (or asks it to take focus again). */
  show: () => void;
  close: () => void;
  setQuery: (query: FindQuery) => void;
  /** Moves to the next (1) or previous (-1) match, wrapping. */
  step: (direction: 1 | -1) => void;
  matchAt: (pos: CellPos) => MatchState;
  /** Changes whenever the bar should take focus. */
  focusTick: number;
};

const EMPTY_QUERY: FindQuery = { query: "", regex: false, caseSensitive: false };

const keyOf = (q: FindQuery) => `${String(q.regex)}${String(q.caseSensitive)}${q.query}`;

/** The find bar's state over the loaded rows; `goTo` selects and scrolls to a match. */
export function useFind<V>(options: {
  rows: readonly (readonly V[])[];
  display: readonly number[];
  copyText: (value: V) => string | null;
  /** A query set by the app; the bar opens with it whenever it changes. */
  outside: FindQuery | undefined;
  onFindResult: ((report: FindReport) => void) | undefined;
  goTo: (pos: CellPos) => void;
}): FindState {
  const { rows, display, copyText, outside, onFindResult, goTo } = options;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<FindQuery>(outside ?? EMPTY_QUERY);
  const [focusTick, setFocusTick] = useState(0);
  // The current match belongs to one query; another query starts from the first match.
  const [position, setPosition] = useState({ key: "", index: 0 });

  // Follow the app's query (state adjusted during render, as React advises over an effect).
  const outsideKey = outside ? keyOf(outside) : null;
  const [seenOutside, setSeenOutside] = useState<string | null>(null);
  if (outside && outsideKey !== seenOutside) {
    setSeenOutside(outsideKey);
    setQuery(outside);
    setOpen(true);
  }

  const active = open ? query : EMPTY_QUERY;
  const result = useMemo(
    () => findMatches(rows, display, copyText, active),
    [rows, display, copyText, active],
  );
  const key = keyOf(active);
  const count = result.matches.length;
  const current =
    count === 0 ? null : position.key === key ? Math.min(position.index, count - 1) : 0;
  const currentPos = current === null ? undefined : result.matches[current];

  // A new query goes to its first match.
  const target = currentPos ? `${String(currentPos.row)}:${String(currentPos.col)}` : null;
  useEffect(() => {
    if (currentPos) goTo(currentPos);
    // Only a new current match moves the selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, key]);

  useEffect(() => {
    onFindResult?.({ matches: count, current, error: result.error });
    // Only the figures matter, not the callback identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, current, result.error]);

  const matched = useMemo(
    () => new Set(result.matches.map((m) => `${String(m.row)}:${String(m.col)}`)),
    [result],
  );

  return {
    open,
    query,
    report: { matches: count, current, error: result.error },
    show: () => {
      setOpen(true);
      setFocusTick((t) => t + 1);
    },
    close: () => {
      setOpen(false);
    },
    setQuery,
    step: (direction) => {
      if (current === null) return;
      setPosition({ key, index: (current + direction + count) % count });
    },
    matchAt: (pos) => {
      const at = `${String(pos.row)}:${String(pos.col)}`;
      if (at === target) return "current";
      return matched.has(at) ? "match" : undefined;
    },
    focusTick,
  };
}
