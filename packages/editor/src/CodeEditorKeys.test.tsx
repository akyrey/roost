import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EditorSelection } from "@codemirror/state";
import { EditorView } from "codemirror";
import type { ComponentProps } from "react";

import { CodeEditor } from "./CodeEditor";

type Props = ComponentProps<typeof CodeEditor>;

function editor(overrides: Partial<Props> = {}) {
  return (
    <CodeEditor
      initialText={"one\ntwo"}
      label="Body"
      language="text"
      wrap={false}
      invalid={false}
      onChange={vi.fn()}
      {...overrides}
    />
  );
}

const content = () => screen.getByLabelText("Body");
const key = (target: Element, init: KeyboardEventInit & { keyCode?: number }) => {
  act(() => {
    fireEvent.keyDown(target, init);
  });
};

describe("CodeEditor keymap", () => {
  it("has no Vim mode line in the standard keymap", () => {
    render(editor());

    expect(document.querySelector(".cm-vim-panel")).toBeNull();
  });

  it("in Vim mode shows the mode line and changes mode with Vim's keys", async () => {
    render(editor({ keymap: "vim" }));

    await screen.findByText("--NORMAL--");
    key(content(), { key: "i", code: "KeyI" });
    await screen.findByText("--INSERT--");
    key(content(), { key: "Escape", code: "Escape" });
    key(content(), { key: "v", code: "KeyV" });
    await screen.findByText("--VISUAL--");
  });

  it("saves on :w", async () => {
    const onSave = vi.fn();
    render(editor({ keymap: "vim", onSave }));
    await screen.findByText("--NORMAL--");

    key(content(), { key: ":", code: "Semicolon", shiftKey: true });
    const prompt = await waitFor(() => {
      const input = document.querySelector<HTMLInputElement>(".cm-vim-panel input");
      if (!input) throw new Error("no ex prompt");
      return input;
    });
    fireEvent.change(prompt, { target: { value: "w" } });
    // The library's ex prompt reads the legacy keyCode.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    key(prompt, { key: "Enter", code: "Enter", keyCode: 13 });

    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("drops Vim when the keymap goes back to standard, keeping the text", async () => {
    const { rerender } = render(editor({ keymap: "vim" }));
    await screen.findByText("--NORMAL--");

    rerender(editor({ keymap: "standard" }));

    expect(document.querySelector(".cm-vim-panel")).toBeNull();
    expect(content()).toHaveTextContent("onetwo");
  });

  it("keeps Vim when the editor is rebuilt for a wrap change", async () => {
    const { rerender } = render(editor({ keymap: "vim" }));
    await screen.findByText("--NORMAL--");

    rerender(editor({ keymap: "vim", wrap: true }));

    expect(screen.getByText("--NORMAL--")).toBeInTheDocument();
  });
});

describe("CodeEditor onCursorChange", () => {
  it("reports the cursor while the editor has focus, and null when it loses it", async () => {
    const onCursorChange = vi.fn();
    render(editor({ onCursorChange }));
    const view = EditorView.findFromDOM(content());
    if (!view) throw new Error("no editor");

    act(() => {
      view.focus();
      view.dispatch({ selection: EditorSelection.single(4, 7) });
    });
    expect(onCursorChange).toHaveBeenLastCalledWith({
      line: 2,
      column: 4,
      selectedChars: 3,
      selectedLines: 1,
    });

    act(() => {
      view.contentDOM.blur();
    });
    // CodeMirror notices a blur a moment later.
    await waitFor(() => {
      expect(onCursorChange).toHaveBeenLastCalledWith(null);
    });
  });
});
