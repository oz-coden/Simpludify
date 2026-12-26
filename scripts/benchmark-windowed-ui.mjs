// Run this file from either checkout. Old versions are measured on ordinary controls only.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
assert.equal(
  git("status", "--porcelain"),
  "",
  "Save the candidate before measuring",
);
const { createServer } = await import(
  pathToFileURL(resolve("scripts/workspace-vite.mjs")).href
);
const server = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true },
});
const measure = (node) => ({ width: node.text.length * 8, height: 20 });
const times = (run, samples = 100) => {
  const elapsed = [];
  for (let i = 0; i < samples + 10; i++) {
    const start = performance.now();
    run(i);
    if (i >= 10) elapsed.push(performance.now() - start);
  }
  elapsed.sort((a, b) => a - b);
  return {
    p50: (elapsed[samples / 2] + elapsed[samples / 2 - 1]) / 2,
    p95: elapsed[Math.ceil(0.95 * samples) - 1],
  };
};
try {
  const {
    Scene,
    CanvasButton,
    CanvasLabel,
    CanvasPanel,
    CanvasUI,
    CanvasScroll,
    CanvasVirtualList,
  } = await server.ssrLoadModule("/packages/core/src/index.ts");
  const button = (i) =>
    CanvasButton(String(i), () => {}, { height: 20, padding: 0, shrink: 0 });
  const run = (count, virtual) => {
    const scene = new Scene("rows");
    const start = performance.now();
    let created = 0;
    const row = (i) => {
      created++;
      return button(i);
    };
    const list = virtual
      ? CanvasVirtualList({ count, rowHeight: 20, createRow: row })
      : CanvasScroll(Array.from({ length: count }, (_, i) => row(i)));
    const ui = new CanvasUI(scene, list);
    const layout = () => ui.layout(300, 100, measure);
    layout();
    const initial = ui.diagnostics;
    const mountMs = performance.now() - start;
    const before = performance.now();
    assert.equal(ui.hitTest(10, 1)?.text, "0");
    const firstPickMs = performance.now() - before;
    const hitIndexVisits = ui.diagnostics.indexVisits - initial.indexVisits;
    assert.equal(list.maxScrollY, count * 20 - 100);
    const jump = times((i) => {
      list.scrollTo(0, i % 2 ? 0 : list.maxScrollY);
      layout();
      assert.equal(ui.hitTest(10, 99)?.text, String(i % 2 ? 4 : count - 1));
    });
    const after = ui.diagnostics;
    const diff = (key) => (after[key] - initial[key]) / 110;
    const result = {
      count,
      virtual,
      mountMs,
      firstPickMs,
      hitIndexVisits,
      initialNodes: initial.nodes,
      initialIndexVisits: initial.indexVisits,
      created,
      jumpMs: jump,
      arrangedPerJump: diff("layoutVisits"),
      projectedPerJump: diff("projectionVisits"),
      indexVisitsPerJump: diff("indexVisits") - hitIndexVisits / 110,
    };
    scene.dispose();
    return result;
  };
  const scene = new Scene("sibling");
  const label = CanvasLabel("edit");
  const panel = CanvasPanel([label, button(1)], {
    width: 140,
    height: 60,
    shrink: 0,
  });
  const ui = new CanvasUI(
    scene,
    CanvasScroll([panel, ...Array.from({ length: 5000 }, (_, i) => button(i))]),
  );
  const sync = () => ui.layout(300, 200, measure);
  sync();
  ui.hitTest(1, 1);
  const before = ui.diagnostics;
  const ms = times((i) => {
    label.setText(String(i));
    sync();
    assert.equal(ui.hitTest(1, 25)?.text, "1");
  });
  const edit = {
    ms,
    layoutVisits: (ui.diagnostics.layoutVisits - before.layoutVisits) / 110,
    indexVisits: (ui.diagnostics.indexVisits - before.indexVisits) / 110,
  };
  scene.dispose();
  const rows = [run(5000, false)];
  if (CanvasVirtualList) rows.push(run(5000, true), run(1_000_000, true));
  console.log(
    JSON.stringify(
      { revision: git("rev-parse", "HEAD"), node: process.version, edit, rows },
      null,
      2,
    ),
  );
} finally {
  await server.close();
}
