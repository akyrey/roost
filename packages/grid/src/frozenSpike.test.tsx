/** Spike 11.2: frozen columns beside TanStack Virtual's column virtualisation. The virtualiser
 * covers only the unfrozen columns and is told where they start (`scrollMargin`); the frozen
 * ones are drawn by the grid in a sticky group. Results are in SPIKE-11.2.md. */
import { type Virtualizer, useVirtualizer } from "@tanstack/react-virtual";
import { act, render } from "@testing-library/react";
import { useRef } from "react";

const ROW_NUMBER = 56;
const WIDTH = 100;
const COLUMNS = 50;
const VIEWPORT = 800;

type Probe = { current: Virtualizer<HTMLDivElement, Element> | null };

function Columns({ frozen, probe }: { frozen: number; probe: Probe }) {
  const scroller = useRef<HTMLDivElement>(null);
  const frozenWidth = frozen * WIDTH;
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    horizontal: true,
    count: COLUMNS - frozen,
    getScrollElement: () => scroller.current,
    estimateSize: () => WIDTH,
    overscan: 0,
    scrollMargin: ROW_NUMBER + frozenWidth,
    scrollPaddingStart: ROW_NUMBER + frozenWidth,
  });
  probe.current = virtualizer;
  return (
    <div ref={scroller} data-testid="scroller" style={{ overflow: "auto" }}>
      {virtualizer.getVirtualItems().map((item) => (
        <span key={item.key} data-index={item.index + frozen} data-start={item.start} />
      ))}
    </div>
  );
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(VIEWPORT);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(VIEWPORT);
  // The virtualiser clamps a scroll to scrollWidth - clientWidth; jsdom has no layout.
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(
    ROW_NUMBER + COLUMNS * WIDTH,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

const shown = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("span")).map((s) => Number(s.dataset.index));

function scrollTo(element: HTMLElement, left: number) {
  act(() => {
    element.scrollLeft = left;
    element.dispatchEvent(new Event("scroll"));
  });
}

describe("spike 11.2: frozen columns with column virtualisation", () => {
  it("places the first unfrozen column right after the row numbers and the frozen columns", () => {
    const probe: Probe = { current: null };
    const { container } = render(<Columns frozen={2} probe={probe} />);

    const first = container.querySelector("span");
    expect(first?.dataset.index).toBe("2");
    expect(Number(first?.dataset.start)).toBe(ROW_NUMBER + 2 * WIDTH);
    // The total excludes the margin, so the content width is margin + total.
    expect(probe.current?.getTotalSize()).toBe((COLUMNS - 2) * WIDTH);
  });

  it("windows only the unfrozen columns as the grid scrolls", () => {
    const probe: Probe = { current: null };
    const { container, getByTestId } = render(<Columns frozen={2} probe={probe} />);

    scrollTo(getByTestId("scroller"), 2000);

    const indexes = shown(container);
    expect(indexes).not.toContain(0);
    expect(indexes).not.toContain(1);
    // Content x of column i (i ≥ 2) is 56 + 100·i; at scroll 2000 the viewport is 2000–2800.
    expect(Math.min(...indexes)).toBeLessThanOrEqual(20);
    expect(Math.max(...indexes)).toBeGreaterThanOrEqual(27);
  });

  it("scrolls a column into view just right of the frozen group, not under it", () => {
    const probe: Probe = { current: null };
    const { getByTestId } = render(<Columns frozen={2} probe={probe} />);
    const scroller = getByTestId("scroller");
    const scrollToSpy = vi.fn((options: ScrollToOptions) => {
      scroller.scrollLeft = options.left ?? 0;
    });
    scroller.scrollTo = scrollToSpy as unknown as typeof scroller.scrollTo;

    // Column 30 is virtual index 28.
    act(() => {
      probe.current?.scrollToIndex(28, { align: "start" });
    });

    const left = scrollToSpy.mock.lastCall?.[0].left ?? -1;
    // Its content x is 56 + 3000; minus the sticky width (56 + 200) it sits at the group's edge.
    expect(left).toBe(56 + 3000 - (56 + 200));
  });

  it("works with nothing frozen, as the grid does today", () => {
    const probe: Probe = { current: null };
    const { container } = render(<Columns frozen={0} probe={probe} />);

    expect(shown(container)[0]).toBe(0);
    expect(Number(container.querySelector("span")?.dataset.start)).toBe(ROW_NUMBER);
  });
});
