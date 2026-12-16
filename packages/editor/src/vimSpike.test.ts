/** Spike 11.2: how `@replit/codemirror-vim` sits with Roost's CodeMirror 6 packages and an
 * app's ⌘ shortcuts. Kept as a regression test: a library upgrade that starts taking ⌘ keys or
 * needs another order fails here. Results are written up in SPIKE-11.2.md. */
import type { Extension } from "@codemirror/state";
import { act, fireEvent } from "@testing-library/react";

type CM = typeof import("codemirror");
type View = typeof import("@codemirror/view");
type State = typeof import("@codemirror/state");
type VimModule = typeof import("@replit/codemirror-vim");

// CodeMirror reads the platform when it loads, so the Mac stub must come before the imports.
const realPlatform = navigator.platform;
let cm: CM;
let view: View;
let state: State;
let vimModule: VimModule;

beforeAll(async () => {
  Object.defineProperty(navigator, "platform", { value: "MacIntel", configurable: true });
  vi.resetModules();
  cm = await import("codemirror");
  view = await import("@codemirror/view");
  state = await import("@codemirror/state");
  vimModule = await import("@replit/codemirror-vim");
});

afterAll(() => {
  Object.defineProperty(navigator, "platform", { value: realPlatform, configurable: true });
});

const META = { metaKey: true };

type Setup = {
  editor: InstanceType<View["EditorView"]>;
  calls: string[];
  key: (key: string, code: string, extra?: Record<string, boolean | number>) => void;
  mode: () => string;
};

/** An editor with the app's ⌘ keys at `precedence`, and Vim first or after `basicSetup`. */
function setup(order: "vim-first" | "vim-last", precedence: "highest" | "default"): Setup {
  const calls: string[] = [];
  const app = view.keymap.of(
    ["Mod-Enter", "Mod-s", "Mod-Shift-f", "Mod-.", "Ctrl-d"].map((key) => ({
      key,
      run: () => {
        calls.push(key);
        return true;
      },
    })),
  );
  const appKeys: Extension = precedence === "highest" ? state.Prec.highest(app) : app;
  const vim = vimModule.vim({ status: true });
  const extensions =
    order === "vim-first" ? [vim, cm.basicSetup, appKeys] : [cm.basicSetup, appKeys, vim];
  const parent = document.createElement("div");
  document.body.append(parent);
  const editor = new view.EditorView({
    parent,
    state: state.EditorState.create({ doc: "select 1;\nselect 2;", extensions }),
  });
  editor.focus();
  const key = (k: string, code: string, extra: Record<string, boolean | number> = {}) => {
    act(() => {
      fireEvent.keyDown(editor.contentDOM, { key: k, code, ...extra });
    });
  };
  const mode = () => parent.querySelector(".cm-vim-panel")?.textContent ?? "";
  return { editor, calls, key, mode };
}

describe("spike 11.2: @replit/codemirror-vim with app shortcuts", () => {
  it("exports vim(), getCM() and the CodeMirror adapter, and shows the mode in its panel", () => {
    const { editor, key, mode } = setup("vim-first", "highest");

    expect(vimModule.getCM(editor)).not.toBeNull();
    expect(typeof vimModule.CodeMirror.commands).toBe("object");
    expect(mode()).toContain("--NORMAL--");
    key("i", "KeyI");
    expect(mode()).toContain("--INSERT--");
    key("Escape", "Escape");
    key("v", "KeyV");
    expect(mode()).toContain("--VISUAL--");
    key("Escape", "Escape");
    key("d", "KeyD");
    // A pending operator shows in the panel until it completes.
    expect(mode()).toContain("d");
    editor.destroy();
  });

  /** Every app ⌘ key in normal, insert and visual mode; the app's keymap records which reached it. */
  function inEveryMode({ key, mode }: Setup): void {
    const all = () => {
      key("Enter", "Enter", META);
      key("s", "KeyS", META);
      key("F", "KeyF", { ...META, shiftKey: true, keyCode: 70 });
      key(".", "Period", META);
    };
    all();
    key("i", "KeyI");
    expect(mode()).toContain("--INSERT--");
    all();
    key("Escape", "Escape");
    key("v", "KeyV");
    expect(mode()).toContain("--VISUAL--");
    all();
  }

  it("with Vim first and the app's keys at Prec.highest, every ⌘ key fires in every mode", () => {
    const setUp = setup("vim-first", "highest");

    inEveryMode(setUp);

    // ⌘ keys never change Vim's mode.
    expect(setUp.mode()).toContain("--VISUAL--");
    const expected = ["Mod-Enter", "Mod-s", "Mod-Shift-f", "Mod-."];
    expect(setUp.calls).toEqual([...expected, ...expected, ...expected]);
    setUp.editor.destroy();
  });

  it("at default precedence after basicSetup, ⌘↩ goes to basicSetup's insertBlankLine, not Vim", () => {
    const setUp = setup("vim-first", "default");

    inEveryMode(setUp);

    // Vim lets every ⌘ key through; basicSetup's own Mod-Enter wins over a later keymap (and,
    // being an edit, drops visual mode).
    const expected = ["Mod-s", "Mod-Shift-f", "Mod-."];
    expect(setUp.calls).toEqual([...expected, ...expected, ...expected]);
    setUp.editor.destroy();
  });

  it("with Vim first, Vim sees a key before every keymap, even one at Prec.highest", () => {
    const { editor, calls, key } = setup("vim-first", "highest");

    // ⌃D is Vim's half-page down; the app's Prec.highest binding never runs.
    key("d", "KeyD", { ctrlKey: true, keyCode: 68 });

    expect(calls).toEqual([]);
    editor.destroy();
  });

  it("with Vim first, Escape leaves insert mode even though basicSetup binds Escape", () => {
    const { editor, key, mode } = setup("vim-first", "default");

    key("i", "KeyI");
    key("Escape", "Escape");

    expect(mode()).toContain("--NORMAL--");
    editor.destroy();
  });

  it("with Vim after basicSetup, Vim still sees the keys basicSetup leaves alone", () => {
    const { editor, key, mode } = setup("vim-last", "default");

    key("i", "KeyI");
    expect(mode()).toContain("--INSERT--");
    key("Escape", "Escape");
    expect(mode()).toContain("--NORMAL--");
    editor.destroy();
  });

  it("with Vim after basicSetup, basicSetup's keys win over Vim's (Mod-f opens search)", () => {
    const first = setup("vim-first", "default");
    first.key("f", "KeyF", META);
    const firstHasSearch = first.editor.dom.querySelector(".cm-search") !== null;
    first.editor.destroy();

    const last = setup("vim-last", "default");
    last.key("f", "KeyF", META);
    const lastHasSearch = last.editor.dom.querySelector(".cm-search") !== null;
    last.editor.destroy();

    // Vim binds no ⌘ keys, so ⌘F reaches CodeMirror's search panel either way.
    expect(firstHasSearch).toBe(true);
    expect(lastHasSearch).toBe(true);
  });

  it("with Vim after basicSetup, a normal-mode key with a basicSetup binding goes to basicSetup", () => {
    // `Enter` in normal mode is a Vim motion (next line); basicSetup's insertNewline also binds
    // it. Vim must come first or Enter inserts a line break in normal mode.
    const first = setup("vim-first", "default");
    first.key("Enter", "Enter");
    const firstDoc = first.editor.state.doc.toString();
    first.editor.destroy();

    const last = setup("vim-last", "default");
    last.key("Enter", "Enter");
    const lastDoc = last.editor.state.doc.toString();
    last.editor.destroy();

    expect(firstDoc).toBe("select 1;\nselect 2;");
    expect(lastDoc).not.toBe("select 1;\nselect 2;");
  });
});
