/** Vim mode (Dunlin task 11.12), loaded only when an editor asks for it, so the default bundle
 * does not carry it. Spike 11.2: the extension goes before `basicSetup`, and its status panel is
 * the mode line (`--NORMAL--`, `--INSERT--`, `--VISUAL--`, pending keys and the `:` prompt). */
import type { Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

/** Each editor's save action, for `:w`. Weak, so a closed editor is not kept alive. */
const savers = new WeakMap<EditorView, () => void>();
let loading: Promise<Extension> | null = null;

/** The Vim extension with its mode line. One load for every editor; a failed load (a missing
 * chunk) is tried again next time. */
export function loadVim(): Promise<Extension> {
  loading ??= import("@replit/codemirror-vim").then(
    ({ CodeMirror, vim }) => {
      // `:w` and `:write` call this one global; send it to the editor it was typed in.
      CodeMirror.commands.save = (cm: { cm6: EditorView }) => {
        savers.get(cm.cm6)?.();
      };
      return vim({ status: true });
    },
    (caught: unknown) => {
      loading = null;
      throw caught;
    },
  );
  return loading;
}

/** Makes `:w` in `view` call `save`. An app with its own editor uses this rather than setting
 * `CodeMirror.commands.save` itself, which would take `:w` from every other editor. */
export function onVimSave(view: EditorView, save: () => void): void {
  savers.set(view, save);
}
