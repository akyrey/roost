import { EditorSelection, EditorState } from "@codemirror/state";

import { cursorInfo, describeCursor } from "./cursor";

const at = (doc: string, anchor: number, head = anchor) =>
  EditorState.create({ doc, selection: EditorSelection.single(anchor, head) });

describe("cursorInfo", () => {
  it("gives the line and column, counting from one", () => {
    expect(cursorInfo(at("SELECT 1;\nSELECT 22;", 0))).toEqual({
      line: 1,
      column: 1,
      selectedChars: 0,
      selectedLines: 0,
    });
    expect(describeCursor(cursorInfo(at("SELECT 1;\nSELECT 22;", 14)))).toBe("Ln 2, Col 5");
  });

  it("adds the selection's size, in code points and lines", () => {
    expect(describeCursor(cursorInfo(at("ab\ncd\nef", 1, 7)))).toBe(
      "Ln 3, Col 2 (6 chars, 3 lines)",
    );
    expect(describeCursor(cursorInfo(at("x 😀 y", 0, 4)))).toBe("Ln 1, Col 4 (3 chars, 1 line)");
    expect(describeCursor(cursorInfo(at("abc", 2, 3)))).toBe("Ln 1, Col 4 (1 char, 1 line)");
  });
});
