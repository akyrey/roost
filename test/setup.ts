import "@testing-library/jest-dom/vitest";

// jsdom has no layout: CodeMirror measures text through Range rects in an animation frame,
// which can run after a test ends. Empty rects keep it quiet.
const emptyRects = (): DOMRectList => {
  const list: DOMRect[] = [];
  return Object.assign(list, {
    item: (index: number) => list[index] ?? null,
  });
};
Range.prototype.getClientRects = emptyRects;
Range.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);
