import { readFileSync, writeFileSync } from "node:fs";
import { arch, cpus, platform, release } from "node:os";
import { resolve } from "node:path";
import { compareBaseline, measureRegression } from "./benchmark-regression.mjs";
import { createServer } from "./workspace-vite.mjs";

function option(flag) {
  const index = process.argv.indexOf(flag);
  if (index < 0) return;
  const file = process.argv[index + 1];
  if (!file || file.startsWith("--"))
    throw new Error(`Missing path for ${flag}`);
  return resolve(file);
}
const out = option("--out");
const compare = option("--compare");
if (compare && compare === out)
  throw new Error("Use distinct baseline and output files");
const baseline = compare
  ? JSON.parse(readFileSync(compare, "utf8"))
  : undefined;

const server = await createServer({
  configFile: false,
  logLevel: "silent",
  server: { middlewareMode: true },
});
try {
  const { Engine, Character, Action, ActionController, defineActions } =
    await server.ssrLoadModule("/packages/runtime/src/index.ts");
  const results = [];
  for (const count of [0, 1000]) {
    const engine = new Engine({ seed: 42 });
    const actions = defineActions({ Move: Action.axis2D() });
    const controls = new ActionController(actions, {
      scene: engine.scene,
      input: engine.input,
    });
    const movement = controls.reader(actions.Move);
    for (let i = 0; i < count; i++) engine.scene.add(Character({ movement }));
    controls.createSource().set(actions.Move, { x: 1, y: 0 });
    for (let i = 0; i < 1000; i++) engine.step(1 / 60);
    const durations = [],
      before = process.memoryUsage().heapUsed;
    for (let i = 0; i < 5000; i++) {
      const time = performance.now();
      engine.step(1 / 60);
      durations.push(performance.now() - time);
    }
    const after = process.memoryUsage().heapUsed;
    durations.sort((a, b) => a - b);
    const percentile = (p) => durations[Math.floor((durations.length - 1) * p)];
    results.push({
      workload: count ? "1000 moving characters (Runtime)" : "idle Runtime",
      samples: durations.length,
      milliseconds: {
        p50: percentile(0.5),
        p95: percentile(0.95),
        p99: percentile(0.99),
      },
      heapBefore: before,
      heapAfter: after,
    });
    engine.dispose();
  }
  const regression = await measureRegression(server);
  const report = {
    date: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: platform(),
      release: release(),
      arch: arch(),
      cpu: cpus()[0]?.model,
      logicalCpus: cpus().length,
    },
    scope:
      "Runtime steps, grid refresh and isolated broad phases; no rendering, no GC control, no hardware performance guarantee",
    results: [...results, ...regression.results],
    broadPhase: regression.comparison,
  };
  const output = `${JSON.stringify(report, null, 2)}\n`;
  if (out) writeFileSync(out, output);
  console.log(output);
  if (compare) compareBaseline(report, baseline);
} finally {
  await server.close();
}
