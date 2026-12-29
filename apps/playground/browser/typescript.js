import { autocompletion } from "@codemirror/autocomplete";
import { javascript } from "@codemirror/lang-javascript";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { linter, setDiagnostics } from "@codemirror/lint";
import { EditorView, hoverTooltip, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { basicSetup } from "codemirror";

function languageService(url) {
  const worker = new Worker(url);
  let serial = 0,
    failure;
  const pending = new Map();
  worker.onmessage = ({ data }) => {
    const call = pending.get(data.id);
    if (!call) return;
    pending.delete(data.id);
    if (data.error) call.reject(Error(data.error));
    else call.resolve(data.result);
  };
  worker.onerror = (e) => {
    failure = Error(e.message || "TypeScript worker unavailable");
    for (const call of pending.values()) call.reject(failure);
    pending.clear();
  };
  return (kind, code, pos) =>
    new Promise((resolve, reject) => {
      if (failure) {
        reject(failure);
        return;
      }
      const id = ++serial;
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, kind, code, pos });
    });
}
const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier], color: "var(--keyword)" },
  { tag: [tags.string, tags.regexp], color: "var(--accent)" },
  {
    tag: [
      tags.function(tags.variableName),
      tags.function(tags.propertyName),
      tags.typeName,
      tags.className,
    ],
    color: "var(--function)",
  },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--number)" },
  { tag: tags.comment, color: "var(--muted)", fontStyle: "italic" },
]);

export function editor({ parent, dir, onEdit, onRun, onCheck, onError }) {
  const ask = languageService(`${dir}compiler.js`);
  function create(code) {
    return new EditorView({
      parent,
      doc: code,
      extensions: [
        javascript({ typescript: true }),
        syntaxHighlighting(colors),
        EditorView.contentAttributes.of({
          "aria-label": "main.ts",
          spellcheck: "false",
        }),
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              onRun();
              return true;
            },
          },
        ]),
        basicSetup,
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onEdit(update.state.doc.toString());
        }),
        linter(
          async (view) => {
            const doc = view.state.doc;
            try {
              const { errors } = await ask("lint", doc.toString());
              if (doc === view.state.doc && view.dom.isConnected)
                onCheck(errors);
              return errors;
            } catch (error) {
              onError(error);
              return [];
            }
          },
          { delay: 350 },
        ),
        autocompletion({
          override: [
            async (context) => {
              const word = context.matchBefore(/[\w$]*/);
              if (
                !word ||
                (!context.explicit &&
                  !word.text &&
                  context.state.sliceDoc(word.from - 1, word.from) !== ".")
              )
                return null;
              try {
                const result = await ask(
                  "complete",
                  context.state.doc.toString(),
                  context.pos,
                );
                if (context.aborted || !result.length) return null;
                return {
                  from: word.from,
                  options: result,
                  validFor: /^[\w$]*$/,
                };
              } catch (error) {
                onError(error);
                return null;
              }
            },
          ],
        }),
        hoverTooltip(async (view, pos) => {
          const doc = view.state.doc;
          try {
            const info = await ask("hover", doc.toString(), pos);
            if (!info || view.state.doc !== doc) return null;
            return {
              pos: info.start,
              end: info.start + info.length,
              above: true,
              create() {
                const dom = document.createElement("div");
                dom.className = "signature";
                dom.textContent = info.text;
                return { dom };
              },
            };
          } catch (error) {
            onError(error);
            return null;
          }
        }),
      ],
    });
  }
  let view;
  return {
    load(code) {
      view?.destroy();
      view = create(code);
    },
    read() {
      return view.state.doc.toString();
    },
    imports(code) {
      return ask("imports", code);
    },
    async compile() {
      const source = view.state.doc;
      const result = await ask("emit", source.toString());
      if (view.state.doc !== source) return;
      view.dispatch(setDiagnostics(view.state, result.errors));
      onCheck(result.errors);
      return result;
    },
  };
}
