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
  shared = false;
const storageKey = () => `simpludify:${base}:${sample.id}`;
function remember(code) {
  revision++;
  if (el("state").dataset.phase === "checking") stop();
  check.textContent = "TypeScript…";
  const changed = code !== sample.code;
  el("changes").textContent = changed ? t("編集中", "Edited") : "";
  if (shared) return;
  try {
    if (changed) localStorage.setItem(storageKey(), code);
    else localStorage.removeItem(storageKey());
    el("changes").textContent = changed ? t("保存済み", "Saved") : "";
  } catch {
    el("changes").textContent = t("保存不可", "Not saved");
  }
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
    if (token === revision) preview(result.js, sdk, css, metadata.assets);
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
  select.value = sample.id;
  el("original").href = `${base}${sample.route}#${sample.anchor}`;
  const url = new URL(location.href);
  url.search = "";
  url.searchParams.set("example", sample.id);
  url.hash = hash;
  history.replaceState(null, "", url);
  url.pathname = `${base}${en ? "" : "en/"}playground.html`;
  el("language").href = url.href;
  shared = Boolean(hash);
  let code = sample.code;
  el("changes").textContent = "";
  if (shared) {
    notice.textContent = t(
      "共有されたコードです。実行前に内容を確認してください。下書きは上書きしません。",
      "Shared code. Review it before running. Your draft is separate.",
    );
    try {
      if (!hash.startsWith("#code=") || hash.length > 65536) throw Error();
      code = decodeURIComponent(hash.slice(6));
    } catch {
      notice.textContent = t(
        "共有リンクを読み込めないため、元の例を表示しています。",
        "Invalid share link. Showing the original example.",
      );
    }
  } else {
    notice.textContent = sample.adapted
      ? t(
          "掲載例に初期化・結果表示・サンプル素材などを補っています。",
          "Includes setup, output or demo assets for this example.",
        )
      : "";
    try {
      const saved = localStorage.getItem(storageKey());
      if (saved !== null) {
        code = saved;
        el("changes").textContent = t("保存済み", "Saved");
        notice.textContent = t(
          "このブラウザの下書きを復元しました。",
          "Restored a draft from this browser.",
        );
      }
    } catch {
      /* Storage is optional. */
    }
  }
  check.textContent = "TypeScript…";
  source.load(code);
  el("run").disabled = false;
  // Only a pristine, build-time example can auto-start. Neither a fragment
  // nor a stored edit is an execution instruction.
  if (!shared && code === sample.code) run();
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
      group.append(new Option(`${title}  #${item.number}`, item.id));
    }
    select.append(group);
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
    const key = new URL(location.href).searchParams.get("example");
    load(
      examples.find((e) => e.id === key) ??
        examples.find(
          (e) => e.id === (en ? "en/getting-started-1" : "getting-started-1"),
        ),
      location.hash,
    );
  };
  select.onchange = () => load(examples.find((e) => e.id === select.value));
  el("run").onclick = run;
  el("stop").onclick = () => {
    retire();
    el("run").focus();
  };
  el("reset").onclick = () => {
    if (
      source.read() !== sample.code &&
      !confirm(
        t(
          "編集内容を破棄して元の例に戻しますか？",
          "Discard edits and restore the original?",
        ),
      )
    )
      return;
    if (!shared) {
      try {
        localStorage.removeItem(storageKey());
      } catch {
        /* No persistent storage. */
      }
    }
    load(sample);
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
  el("zip").onclick = () => project(source.read(), metadata);
  window.addEventListener("hashchange", open);
  window.addEventListener("pagehide", retire);
  open();
}
start().catch(report);
