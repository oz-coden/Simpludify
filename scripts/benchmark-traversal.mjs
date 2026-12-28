// Run from the root of either checkout to compare the same synthetic workloads.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
assert.equal(
  git("status", "--porcelain"),
  "",
  "Commit the workload before measuring",
);
const { createServer } = await import(
  pathToFileURL(resolve("scripts/workspace-vite.mjs")).href
);
const server = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true },
});
const count = 5000;
const result = {
  revision: git("rev-parse", "HEAD"),
  node: process.version,
  count,
  steps: [],
  clear: [],
};

function sample(n, warmup, run) {
  const values = [];
  for (let i = 0; i < n + warmup; i++) {
    const start = performance.now();
    run(i);
    if (i >= warmup) values.push(performance.now() - start);
  }
  values.sort((a, b) => a - b);
  return {
    p50: (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2,
    p95: values[Math.ceil(n * 0.95) - 1],
  };
}
try {
  const {
    Scene,
    Engine,
    Actor,
    Component,
    ComponentPhase,
    defineComponent,
    CanvasUI,
    CanvasRow,
    CanvasButton,
    Collider,
    CollisionWorld,
    CollisionResponse,
    Transform,
  } = await server.ssrLoadModule("/packages/runtime/src/index.ts");
  let visits = 0,
    captures = 0;
  class CountedActor extends Actor {
    beginStep() {
      captures++;
      super.beginStep();
    }
    updatePhase(phase, context) {
      visits++;
      super.updatePhase(phase, context);
    }
  }
  class Task extends Component {
    type = defineComponent("task");
    ticks = 0;
    constructor(phase) {
      super();
      this.phase = phase;
    }
    update() {
      this.ticks++;
    }
  }
  for (const phases of [1, 2, 4]) {
    const engine = new Engine();
    let task;
    for (let i = 0; i < count; i++) {
      const actor = engine.scene.add(new CountedActor());
      for (const phase of Object.values(ComponentPhase).slice(0, phases))
        task = actor.add(new Task(phase));
    }
    visits = 0;
    engine.step(0);
    const dispatches = visits;
    captures = 0;
    const ms = sample(350, 120, () => engine.step(1 / 60));
    result.steps.push({
      phases,
      dispatches,
      stableCaptures: captures / 470,
      ms,
    });
    assert.equal(task.ticks, 471);
    engine.dispose();
  }

  const group = () =>
    Array.from({ length: count }, (_, i) =>
      CanvasButton(String(i), () => {}, {
        width: 60,
        height: 24,
        padding: 0,
        shrink: 0,
      }),
    );
  const scene = new Scene("query"),
    nodes = group();
  const ui = new CanvasUI(scene, CanvasRow(nodes, { wrap: true, gap: 4 }));
  const layout = () => ui.layout(1000, 1000, () => ({ width: 30, height: 20 }));
  layout();
  const hits = (expected) => {
    const check = () => assert.equal(ui.hitTest(1, 1) === expected, true);
    const maintenance = ui.diagnostics.indexVisits;
    check();
    const before = ui.diagnostics;
    const ms = sample(200, 30, check);
    return {
      visits: (ui.diagnostics.hitVisits - before.hitVisits) / 230,
      maintenance:
        maintenance === undefined ? null : before.indexVisits - maintenance,
      ms,
    };
  };
  result.first = hits(nodes[0]);
  result.tabMs = sample(150, 30, (i) =>
    assert.equal(ui.focusNext() === nodes[i], true),
  );
  for (const node of nodes)
    node.setPresentation({ offsetX: -node.bounds.x, offsetY: -node.bounds.y });
  layout();
  result.overlapFront = hits(nodes.at(-1));
  for (const node of nodes.slice(1)) node.enabled = false;
  result.overlapDisabled = hits(nodes[0]);
  scene.dispose();

  for (let i = 0; i < 4; i++) {
    const scene = new Scene("clear"),
      root = CanvasRow(group(), { wrap: true }),
      ui = new CanvasUI(scene, root);
    let notifications = 0;
    ui.subscribe(() => notifications++);
    const start = performance.now();
    root.clear();
    result.clear.push({ ms: performance.now() - start, notifications });
    assert.equal(root.children.length, 0);
    scene.dispose();
  }

  const queries = new Scene("ray"),
    world = new CollisionWorld(queries);
  let lookups = 0;
  class Bystander extends Actor {
    get(type) {
      lookups++;
      return super.get(type);
    }
  }
  for (let i = 1; i < count; i++) queries.add(new Bystander());
  const target = queries.add(new Actor());
  target.add(new Transform({ x: 20, y: 0 }));
  target.add(new Collider({ response: CollisionResponse.Solid }));
  const ray = { from: { x: 0, y: 0 }, to: { x: 30, y: 0 } };
  const cast = () => assert.equal(world.raycast(ray)?.actor === target, true);
  lookups = 0;
  cast();
  const first = lookups;
  lookups = 0;
  const ms = sample(200, 30, cast);
  result.ray = {
    firstBystanderLookups: first,
    warmBystanderLookups: lookups / 230,
    ms,
  };
  queries.dispose();
  console.log(JSON.stringify(result, null, 2));
} finally {
  await server.close();
}
