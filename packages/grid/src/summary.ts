/** The selection summary (Dunlin task 11.4): count, and for numbers sum, average, minimum and
 * maximum. Pure. Values are read through the adapter: `copyText` null means a null value, and
 * `numeric` gives a number as a decimal string. Whole numbers are added exactly as `BigInt`
 * (64-bit values cross IPC as strings); a fraction or exponent makes the figures approximate. */
import type { SelectionRange } from "./selection";
import type { CellAdapter } from "./types";

/** Above this many selected cells only the count is shown, so the UI never stalls. */
export const MAX_SUMMARY_CELLS = 100_000;

export type SummaryNumbers = {
  sum: string;
  average: string;
  min: string;
  max: string;
  /** A fraction took part, so the figures are rounded (shown with ≈). */
  approximate: boolean;
};

export type SelectionSummary = {
  /** Non-null values. */
  count: number;
  nulls: number;
  /** Present when every non-null value is a number. */
  numbers: SummaryNumbers | null;
  /** The selection was too large to add up. */
  capped: boolean;
};

/** What the summary reads of an app's values. */
export type SummaryCells<V> = Pick<CellAdapter<V, never>, "copyText"> & {
  numeric?: (value: V) => string | null;
};

const WHOLE = /^[-+]?\d+$/;

type Totals = { exact: bigint; float: number; approximate: boolean };

function totals(numbers: readonly string[]): Totals | null {
  let total: Totals = { exact: 0n, float: 0, approximate: false };
  for (const text of numbers) {
    if (WHOLE.test(text)) {
      total = { ...total, exact: total.exact + BigInt(text) };
      continue;
    }
    const number = Number(text);
    if (!Number.isFinite(number)) return null;
    total = { ...total, float: total.float + number, approximate: true };
  }
  return total;
}

const round = (n: number): string => String(Number(n.toPrecision(15)));

/** The extremes, exact for whole numbers (a `Number` would round past 2^53). */
function extremes(numbers: readonly string[]): { min: string; max: string } {
  if (!numbers.every((text) => WHOLE.test(text))) {
    const values = numbers.map(Number);
    return { min: round(Math.min(...values)), max: round(Math.max(...values)) };
  }
  const ints = numbers.map((text) => BigInt(text));
  const pick = (better: (a: bigint, b: bigint) => boolean) =>
    ints.reduce((best, n) => (better(n, best) ? n : best)).toString();
  return { min: pick((a, b) => a < b), max: pick((a, b) => a > b) };
}

function figures(numbers: readonly string[]): SummaryNumbers | null {
  const total = totals(numbers);
  if (!total || numbers.length === 0) return null;
  const { min, max } = extremes(numbers);
  if (!total.approximate) {
    const count = BigInt(numbers.length);
    const whole = total.exact / count;
    const average =
      total.exact % count === 0n ? whole.toString() : round(Number(total.exact) / numbers.length);
    return { sum: total.exact.toString(), average, min, max, approximate: false };
  }
  const sum = Number(total.exact) + total.float;
  return { sum: round(sum), average: round(sum / numbers.length), min, max, approximate: true };
}

/** The summary of `selection` in `rows`, or `null` for a single cell or no selection. */
export function summarize<V>(
  rows: readonly (readonly V[])[],
  selection: SelectionRange | null,
  cells: SummaryCells<V>,
): SelectionSummary | null {
  if (!selection) return null;
  const size = (selection.bottom - selection.top + 1) * selection.columns.length;
  if (size < 2) return null;
  if (size > MAX_SUMMARY_CELLS) return { count: size, nulls: 0, numbers: null, capped: true };
  const present: V[] = [];
  let nulls = 0;
  for (const row of rows.slice(selection.top, selection.bottom + 1)) {
    for (const col of selection.columns) {
      const value = row[col];
      if (value === undefined || cells.copyText(value) === null) nulls++;
      else present.push(value);
    }
  }
  const numeric = cells.numeric;
  const numbers = numeric ? present.map(numeric) : [];
  const allNumbers =
    numeric !== undefined && numbers.every((text): text is string => text !== null);
  return {
    count: present.length,
    nulls,
    numbers: allNumbers ? figures(numbers) : null,
    capped: false,
  };
}

/** `12 values, 3 null · Sum 42 · Avg 3.5 · Min 1 · Max 9`, for a status bar. */
export function describeSummary(summary: SelectionSummary): string {
  if (summary.capped) return `${summary.count.toLocaleString("en-US")} cells`;
  const nulls = summary.nulls > 0 ? `, ${String(summary.nulls)} null` : "";
  const noun = summary.count === 1 ? "value" : "values";
  const head = `${summary.count.toLocaleString("en-US")} ${noun}${nulls}`;
  const n = summary.numbers;
  if (!n) return head;
  const approx = n.approximate ? "≈" : "";
  return `${head} · Sum ${approx}${n.sum} · Avg ${approx}${n.average} · Min ${n.min} · Max ${n.max}`;
}
