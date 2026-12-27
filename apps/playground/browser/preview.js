import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";
import runner from "./runner.js?raw";

const el = (id) => document.getElementById(id);
const en = document.documentElement.lang === "en";
export const t = (ja, english) => (en ? english : ja);
const screen = el("screen"),
  empty = el("placeholder"),
  state = el("state"),
  logs = el("logs");
let frame,
  port,
  inspecting = false,
  lastSnapshot;
export function log(message, level = "log") {
  const line = document.createElement("div");
  line.className = level;
  line.textContent = message;
  logs.append(line);
  if (logs.childElementCount > 200) logs.firstChild.remove();
  logs.scrollTop = logs.scrollHeight;
}
export function status(kind, value) {
  state.dataset.phase = kind;
  state.textContent = value;
}
export function report(error) {
  status("error", t("エラー", "Error"));
  log(String(error), "error");
  tabs(false);
}

function controls({ frames, paused } = {}) {
  el("pause").disabled = !frames;
  el("step").disabled = !frames || !paused;
  el("pause").textContent = paused
    ? t("再開", "Resume")
    : t("一時停止", "Pause");
}
function inspect(info) {
  if (!info) {
    el("actors").textContent = t(
      "実行中の Game はありません。",
      "No active Game.",
    );
    lastSnapshot = null;
    return;
  }
  const text = JSON.stringify(
    info,
    (_key, val) => (typeof val === "number" ? +val.toFixed(3) : val),
    2,
  );
  if (lastSnapshot === text) return;
  lastSnapshot = text;
  const parent = el("actors");
  const rows = [`Scene  ${info.scene}    ·    ${info.count} Actors`];
  for (const actor of info.actors) {
    rows.push(`\n${actor.id}${actor.enabled ? "" : "  (disabled)"}`);
    for (const key of ["Transform", "Motion", "Renderable", "ActionMovement"]) {
      if (!actor[key]) continue;
      const values = Object.entries(actor[key]).map(
        ([k, v]) => `${k} ${typeof v === "number" ? +v.toFixed(2) : v}`,
      );
      rows.push(`  ${key}   ${values.join("   ")}`);
    }
  }
  if (info.count > info.actors.length) rows.push("…");
  parent.textContent = rows.join("\n");
}
function tabs(show) {
  inspecting = show;
  el("inspect").setAttribute("aria-pressed", String(show));
  el("console").setAttribute("aria-pressed", String(!show));
  el("actors").hidden = !show;
  logs.hidden = show;
  el("clear").hidden = show;
  port?.postMessage(show ? "inspect" : "console");
}

export function stop() {
  port?.postMessage("dispose");
  port?.close();
  port = undefined;
  frame?.remove();
  frame = undefined;
  controls();
  inspect(null);
  empty.hidden = false;
  empty.textContent = t("「実行」でプレビューを開始", "Press Run to preview");
  el("stop").disabled = true;
  status("idle", t("停止中", "Stopped"));
}
function finished(live) {
  if (state.dataset.phase === "error") return;
  status("done", live ? t("実行中", "Running") : t("完了", "Finished"));
  empty.hidden = live;
  if (!live) {
    empty.textContent = t(
      "描画はありません。コンソールで結果を確認できます。",
      "No active view. Check the console for output.",
    );
    if (!logs.childElementCount)
      log(t("実行が完了しました。", "Execution finished."));
  }
}
function message({ kind, value }, map) {
  if (kind === "failure") {
    let prefix = "";
    if (value.position) {
      const [line, column] = value.position;
      if (
        Number.isSafeInteger(line) &&
        line > 0 &&
        Number.isSafeInteger(column) &&
        column > 0
      ) {
        const source = originalPositionFor(map, { line, column: column - 1 });
        if (source.line != null)
          prefix = `main.ts:${source.line}:${source.column + 1} · `;
      }
    }
    report(prefix + value.message);
  }
  if (kind === "log") log(value.text, value.level);
  if (kind === "controls") {
    controls(value);
    if (state.dataset.phase === "done" && empty.hidden !== value.live)
      finished(value.live);
    else if (value.live && state.dataset.phase === "starting")
      status("loading", t("実行中", "Running"));
  }
  if (kind === "snapshot") inspect(value);
  if (kind === "done") finished(value);
}

export function preview({ js, map }, sdk, css, assets) {
  const positions = new TraceMap(map);
  status("starting", t("起動中", "Starting"));
  empty.hidden = true;
  const iframe = document.createElement("iframe");
  frame = iframe;
  iframe.title = t("実行結果", "Program output");
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.referrerPolicy = "no-referrer";
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  iframe.srcdoc = `<!doctype html><meta charset="utf-8">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'nonce-${nonce}' blob:; worker-src 'none'; style-src 'unsafe-inline'; connect-src data: blob:; img-src data: blob:; media-src data: blob:; font-src data: blob:">
 <meta name="referrer" content="no-referrer">
 <style>html,body,#app{margin:0;height:100%}#app:empty{display:none}body .simpludify{min-height:0}</style>
 <main id="app"></main><script nonce="${nonce}">${runner}</script>`;
  iframe.addEventListener("load", () => {
    if (frame !== iframe) return;
    if (port) {
      stop();
      report(
        t("プレビュー内の移動を検出しました。", "Preview navigation detected."),
      );
      return;
    }
    const channel = new MessageChannel();
    port = channel.port1;
    port.onmessage = (event) => {
      if (channel.port1 === port) message(event.data, positions);
    };
    iframe.contentWindow.postMessage({ js, sdk, css, assets }, "*", [
      channel.port2,
    ]);
    if (inspecting) port.postMessage("inspect");
  });
  screen.append(iframe);
  el("stop").disabled = false;
}
el("pause").onclick = () => port?.postMessage("pause");
el("step").onclick = () => port?.postMessage("step");
el("clear").onclick = () => {
  logs.replaceChildren();
  port?.postMessage("clear");
};
el("inspect").onclick = () => tabs(true);
el("console").onclick = () => tabs(false);
