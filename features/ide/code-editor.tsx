"use client";
import { useEffect, useRef } from "react";
import { EditorView, basicSetup } from "codemirror";
import { EditorState, Compartment } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { sql } from "@codemirror/lang-sql";
const syntax = (id: string) =>
  ({
    python: python(),
    java: java(),
    c: cpp(),
    cpp: cpp(),
    javascript: javascript(),
    typescript: javascript({ typescript: true }),
    html: html(),
    css: css(),
    sql: sql(),
  })[id] ?? [];
export function CodeEditor({
  value,
  onChange,
  language,
  fontSize,
  light,
  onRun,
  onSave,
  onSelection,
  readOnly = false,
}: {
  value: string;
  onChange: (value: string) => void;
  language: string;
  fontSize: number;
  light: boolean;
  onRun: () => void;
  onSave: () => void;
  onSelection?: (value: string) => void;
  readOnly?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const options = useRef(new Compartment());
  const syncing = useRef(false);
  const actions = useRef({ onChange, onRun, onSave, onSelection });
  useEffect(() => {
    actions.current = { onChange, onRun, onSave, onSelection };
  }, [onChange, onRun, onSave, onSelection]);
  useEffect(() => {
    const view = new EditorView({
      parent: root.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          keymap.of([
            indentWithTab,
            {
              key: "Mod-Enter",
              run: () => {
                actions.current.onRun();
                return true;
              },
            },
            {
              key: "Mod-s",
              run: () => {
                actions.current.onSave();
                return true;
              },
            },
          ]),
          EditorView.contentAttributes.of({ "aria-label": "Source code", spellcheck: "false" }),
          EditorView.updateListener.of((update) => {
            if (update.selectionSet || update.docChanged) {
              const { from, to } = update.state.selection.main;
              actions.current.onSelection?.(update.state.sliceDoc(from, to));
            }
            if (update.docChanged && !syncing.current)
              actions.current.onChange(update.state.doc.toString());
          }),
          options.current.of([]),
        ],
      }),
    });
    editor.current = view;
    return () => {
      view.destroy();
      editor.current = null;
    };
    // The document is synchronized below; do not recreate on each keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const view = editor.current;
    if (view && value !== view.state.doc.toString()) {
      syncing.current = true;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
      syncing.current = false;
    }
  }, [value]);
  useEffect(() => {
    editor.current?.dispatch({
      effects: options.current.reconfigure([
        syntax(language),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        EditorView.lineWrapping,
        EditorView.theme(
          {
            "&": {
              fontSize: `${fontSize}px`,
              background: light ? "#fff" : "#101012",
              color: light ? "#18181b" : "#f4f4f5",
            },
            ".cm-content": { minHeight: "300px", fontFamily: "monospace" },
            ".cm-gutters": {
              background: light ? "#f4f4f5" : "#202023",
              color: light ? "#65656d" : "#a1a1aa",
              border: "none",
            },
            ".cm-cursor": { borderLeftColor: light ? "#111" : "#fff" },
          },
          { dark: !light },
        ),
      ]),
    });
  }, [language, fontSize, light, readOnly]);
  return <div className="ide-editor" ref={root} />;
}
