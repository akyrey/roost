import { isolateHistory } from "@codemirror/commands";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { useEffect, useRef } from "react";

import { type CursorInfo, cursorInfo } from "./cursor";
import { type CodeLanguage, type LanguageSet, languageFor, useEditorAppearance } from "./settings";
import { loadVim, onVimSave } from "./vim";

/** The editor's keys: CodeMirror's standard ones, or Vim's (loaded on first use). */
export type EditorKeymap = "standard" | "vim";

type Props = {
  initialText: string;
  /** When given, the editor follows it: a value that differs from the document replaces it as
   * one change, which undo takes back. Echoing the editor's own changes back does nothing. */
  text?: string;
  label: string;
  language: CodeLanguage;
  wrap: boolean;
  invalid: boolean;
  onChange: (text: string) => void;
  /** The app's languages beyond the built-in ones. */
  languages?: LanguageSet;
  /** `vim` loads Vim mode, with a mode line under the text. Defaults to `standard`. */
  keymap?: EditorKeymap;
  /** Vim's `:w`. */
  onSave?: () => void;
  /** The cursor while the editor has focus; `null` when it loses focus. */
  onCursorChange?: (cursor: CursorInfo | null) => void;
};

const invalidAttribute = (invalid: boolean) =>
  EditorView.contentAttributes.of({ "aria-invalid": String(invalid) });

/** Highlighted, editable text.
 * Starts from `initialText` and reports every change; pass `text` to set it from outside too. */
export function CodeEditor({
  initialText,
  text: outside,
  label,
  language,
  wrap,
  invalid,
  onChange,
  languages,
  keymap = "standard",
  onSave,
  onCursorChange,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const appearance = useEditorAppearance();
  const languageExtension = languageFor(language, languages);
  // Kept across rebuilds (a wrap or theme change) so the edit is never lost.
  const text = useRef(initialText);
  const changed = useRef(onChange);
  const saved = useRef(onSave);
  const cursorMoved = useRef(onCursorChange);
  // The keys in use, kept across rebuilds; Vim's arrive once loaded.
  const keys = useRef(new Compartment());
  const keysNow = useRef<Extension>([]);
  const invalidNow = useRef(invalid);
  const validity = useRef(new Compartment());

  useEffect(() => {
    changed.current = onChange;
    saved.current = onSave;
    cursorMoved.current = onCursorChange;
  }, [onChange, onSave, onCursorChange]);

  useEffect(() => {
    if (!host.current) return;
    const created = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: text.current,
        extensions: [
          // Vim goes before every other keymap (spike 11.2).
          keys.current.of(keysNow.current),
          basicSetup,
          appearance,
          languageExtension(),
          wrap ? EditorView.lineWrapping : [],
          EditorView.contentAttributes.of({ "aria-label": label }),
          validity.current.of(invalidAttribute(invalidNow.current)),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              text.current = update.state.doc.toString();
              changed.current(text.current);
            }
            if (update.view.hasFocus) {
              if (update.selectionSet || update.docChanged || update.focusChanged) {
                cursorMoved.current?.(cursorInfo(update.state));
              }
            } else if (update.focusChanged) {
              cursorMoved.current?.(null);
            }
          }),
        ],
      }),
    });
    view.current = created;
    onVimSave(created, () => {
      saved.current?.();
    });
    created.focus();
    return () => {
      view.current = null;
      created.destroy();
    };
  }, [label, languageExtension, wrap, appearance]);

  // Applied as an edit, not a rebuild, so the cursor and the undo history survive.
  useEffect(() => {
    const current = view.current;
    if (outside === undefined || !current || outside === current.state.doc.toString()) return;
    current.dispatch({
      changes: { from: 0, to: current.state.doc.length, insert: outside },
      // Its own undo step, never merged with typing just before or after it.
      annotations: isolateHistory.of("full"),
    });
  }, [outside]);

  useEffect(() => {
    if (keymap !== "vim") {
      keysNow.current = [];
      view.current?.dispatch({ effects: keys.current.reconfigure([]) });
      return;
    }
    let stale = false;
    loadVim().then(
      (extension) => {
        if (stale) return;
        keysNow.current = extension;
        view.current?.dispatch({ effects: keys.current.reconfigure(extension) });
      },
      () => {
        // Without the Vim bundle the editor keeps its standard keys.
      },
    );
    return () => {
      stale = true;
    };
  }, [keymap]);

  // Reconfigured in place: rebuilding the editor would lose the cursor.
  useEffect(() => {
    invalidNow.current = invalid;
    view.current?.dispatch({ effects: validity.current.reconfigure(invalidAttribute(invalid)) });
  }, [invalid]);

  return (
    <div
      ref={host}
      className={`min-h-0 flex-1 overflow-hidden rounded outline outline-1 ${invalid ? "outline-rose-500" : "outline-zinc-700"}`}
    />
  );
}
