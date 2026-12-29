import { openDraft, savedShares, shareKey } from "./drafts.js";
import { project } from "./export.js";
import { log, preview, report, status, stop, t } from "./preview.js";
import { editor } from "./typescript.js";

const el = (id) => document.getElementById(id);
const { lab: dir, base } = document.body.dataset;
const select = el("samples"),
  notice = el("notice"),
  check = el("check");
const en = document.documentElement.lang === "en";
let sample,
  source,
  metadata,
  runtime,
  revision = 0,
  draft,
  unsaved = false;
const shareGroup = document.createElement("optgroup");
shareGroup.label = t(
  "このタブの共有コードの下書き",
  "Shared drafts in this tab",
);
const shares = new Map();
let shareSerial = 0;
const options = new Map();
function syncShare(example, hash, edited) {
  const key = shareKey(base, example.id, hash);
  const existing = shares.get(key);
  if (edited && !existing) {
    shareSerial++;
    const option = new Option(
      `${options.get(example.id).text} · ${shareSerial}`,
      `shared-${shareSerial}`,
    );
    shares.set(key, { example, hash, option });
    shareGroup.append(option);
    if (!shareGroup.isConnected) select.prepend(shareGroup);
  } else if (!edited && existing) {
    existing.option.remove();
    shares.delete(key);
    if (!shares.size) shareGroup.remove();
  }
}
function selectCurrent() {
  select.value = shares.get(draft.key)?.option.value ?? sample.id;
}
function beforeLeave(event) {
  event.preventDefault();
  event.returnValue = true;
}
function markUnsaved(value) {
  unsaved = value;
  if (value) window.addEventListener("beforeunload", beforeLeave);
  else window.removeEventListener("beforeunload", beforeLeave);
}
function mayLeave() {
  return (
    !unsaved ||
    confirm(t("未保存の変更を破棄しますか？", "Discard unsaved changes?"))
  );
}
function showSaved() {
  el("changes").textContent = unsaved
    ? t("未保存", "Not saved")
    : !draft.edited
      ? ""
      : draft.hash
        ? t("タブ内に保存済み", "Saved in tab")
        : t("保存済み", "Saved");
}
function remember(code) {
  revision++;
  if (el("state").dataset.phase === "checking") stop();
  check.textContent = "TypeScript…";
  const edited = draft.edited;
  markUnsaved(!draft.save(code));
  if (draft.hash && edited !== draft.edited) {
    syncShare(sample, draft.hash, draft.edited);
    selectCurrent();
  }
  showSaved();
}
async function get(file, json = false) {
  const response = await fetch(dir + file);
  if (!response.ok) throw Error(`${file} HTTP ${response.status}`);
  return json ? response.json() : response.text();
}
function retire() {
  revision++;
  stop();
}
async function run() {
  retire();
  const token = revision;
  el("logs").replaceChildren();
  el("console").click();
  el("stop").disabled = false;
  status("checking", t("検査中", "Checking"));
  try {
    const result = await source.compile();
    if (token !== revision || !result) return;
    if (result.errors.length) {
      status("error", t("型エラー", "Type error"));
      for (const e of result.errors) {
        const line = source.read().slice(0, e.from).split("\n").length;
        log(`main.ts:${line} · ${e.message}`, "error");
      }
      return;
    }
    runtime ??= Promise.all([get("sdk.js"), get("sdk.css")]);
    const [sdk, css] = await runtime;
    if (token === revision) preview(result, sdk, css, metadata.assets);
  } catch (error) {
    runtime = undefined;
    if (token === revision) report(error);
  }
}
function load(example, hash = "") {
  retire();
  el("logs").replaceChildren();
  el("console").click();
  sample = example;
  draft = openDraft(base, sample, hash);
  markUnsaved(false);
  selectCurrent();
  el("original").href = `${base}${sample.route}#${sample.anchor}`;
  const url = new URL(location.href);
  url.search = "";
  url.searchParams.set("example", sample.id);
  url.hash = hash;
  history.replaceState(null, "", url);
  url.pathname = `${base}${en ? "" : "en/"}playground.html`;
  el("language").href = url.href;
  showSaved();
  if (draft.invalid) {
    notice.textContent = t(
      "共有リンクを読み込めないため、元の例を表示しています。",
      "Invalid share link. Showing the original example.",
    );
  } else if (hash) {
    notice.textContent = t(
      "共有コードです。実行前に確認してください。変更はこのタブ内だけに保存します。",
      "Review shared code before running. Changes are saved only in this tab.",
    );
  } else if (draft.edited) {
    notice.textContent = t(
      "このブラウザの下書きを復元しました。",
      "Restored a draft from this browser.",
    );
  } else {
    notice.textContent = sample.adapted
      ? t(
          "掲載例に初期化・結果表示・サンプル素材などを補っています。",
          "Includes setup, output or demo assets for this example.",
        )
      : "";
  }
  check.textContent = "TypeScript…";
  source.load(draft.code);
  el("run").disabled = false;
  if (!hash && !draft.edited) run();
}
async function start() {
  metadata = await get("examples.json", true);
  const { examples } = metadata;
  for (const lang of [document.documentElement.lang, en ? "ja" : "en"]) {
    const group = document.createElement("optgroup");
    group.label = lang === "ja" ? "日本語" : "English";
    for (const item of examples.filter((e) => e.lang === lang)) {
      const title =
        item.title === item.heading
          ? item.title
          : `${item.title} · ${item.heading}`;
      const option = new Option(`${title}  #${item.number}`, item.id);
      options.set(item.id, option);
      group.append(option);
    }
    select.append(group);
  }
  for (const { id, hash } of savedShares(base)) {
    const example = examples.find((e) => e.id === id);
    if (example) syncShare(example, hash, true);
  }
  source = editor({
    parent: el("editor"),
    dir,
    onEdit: remember,
    onRun: run,
    onError: report,
    onCheck: (errors) => {
      check.dataset.errors = String(errors.length);
      check.textContent = errors.length
        ? `TypeScript · ${errors.length} ${t("件のエラー", "errors")}`
        : "✓ TypeScript";
    },
  });
  const open = () => {
    if (!mayLeave()) {
      const url = new URL(location.href);
      url.hash = draft.hash;
      history.replaceState(null, "", url);
      return;
    }
    const key = new URL(location.href).searchParams.get("example");
    load(
      examples.find((e) => e.id === key) ??
        examples.find(
          (e) => e.id === (en ? "en/getting-started-1" : "getting-started-1"),
        ),
      location.hash,
    );
  };
  select.onchange = () => {
    if (!mayLeave()) return selectCurrent();
    const shared = [...shares.values()].find((s) => s.option.selected);
    if (shared) load(shared.example, shared.hash);
    else load(examples.find((e) => e.id === select.value));
  };
  el("run").onclick = run;
  el("stop").onclick = () => {
    retire();
    el("run").focus();
  };
  el("reset").onclick = () => {
    if (
      source.read() !== draft.original &&
      !confirm(
        draft.hash
          ? t(
              "変更を破棄して共有時のコードに戻しますか？",
              "Discard edits and restore the shared code?",
            )
          : t(
              "編集内容を破棄して元の例に戻しますか？",
              "Discard edits and restore the original?",
            ),
      )
    )
      return;
    if (!draft.save(draft.original)) {
      notice.textContent = t(
        "下書きを削除できませんでした。",
        "Could not remove the draft.",
      );
      return;
    }
    if (draft.hash) syncShare(sample, draft.hash, false);
    load(sample, draft.hash);
  };
  el("share").onclick = async () => {
    const url = new URL(location.href);
    url.hash = `code=${encodeURIComponent(source.read())}`;
    if (url.hash.length > 65536) {
      notice.textContent = t(
        "共有リンクには長すぎます。ZIP を利用してください。",
        "Too long for a share link. Use ZIP instead.",
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(url.href);
      notice.textContent = t(
        "コード全文を含むリンクをコピーしました。",
        "Link copied with the full source.",
      );
    } catch {
      const input = document.createElement("input");
      input.readOnly = true;
      input.setAttribute("aria-label", t("共有リンク", "Share link"));
      input.value = url.href;
      notice.replaceChildren(input);
      input.select();
    }
  };
  el("zip").onclick = async () => {
    const code = source.read();
    try {
      project(code, metadata, await source.imports(code));
    } catch (error) {
      notice.textContent =
        t("ZIP の作成に失敗しました。", "ZIP export failed. ") + String(error);
    }
  };
  window.addEventListener("hashchange", open);
  window.addEventListener("pagehide", retire);
  open();
}
start().catch(report);
