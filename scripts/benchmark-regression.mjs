import assert from "node:assert/strict";

function sample(workload, run, samples = 60) {
  for (let i = 0; i < 15; i++) run();
  const times = [];
  for (let i = 0; i < samples; i++) {
    const start = performance.now();
    run();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const at = (p) => times[Math.ceil(p * samples) - 1];
  return {
    workload,
    samples,
    milliseconds: { p50: at(0.5), p95: at(0.95), p99: at(0.99) },
  };
}

// Compare only broad-phase work: rebuild the index, reject separated AABBs
// and report the same unordered pairs. No events, terrain or solver here.
function sweep(entries, order) {
  const rows = entries.slice();
  const vertical = order(rows, 0);
  let candidates = 0;
  const pairs = [];
  for (const [i, a] of rows.entries()) {
    const f = a.geometry;
    for (let j = i + 1; j < rows.length; j++) {
      const b = rows[j],
        g = b.geometry;
      if (vertical ? g.minY > f.maxY : g.minX > f.maxX) break;
      candidates++;
      if (
        vertical
          ? g.minX > f.maxX || f.minX > g.maxX
          : g.minY > f.maxY || f.minY > g.maxY
      )
        continue;
      pairs.push(Math.min(a.id, b.id) * entries.length + Math.max(a.id, b.id));
    }
  }
  return { pairs, candidates };
}

// A benchmark-only uniform grid. Each pair belongs to the first shared cell.
// Fixtures use small integer indices and boxes 16 units wide.
function bins(entries) {
  const cells = new Map(),
    pairs = [];
  let candidates = 0;
  for (const a of entries) {
    const f = a.geometry;
    for (let x = Math.floor(f.minX / 32); x <= Math.floor(f.maxX / 32); x++) {
      for (let y = Math.floor(f.minY / 32); y <= Math.floor(f.maxY / 32); y++) {
        const key = x * 65536 + y;
        let cell = cells.get(key);
        if (!cell) {
          cell = [];
          cells.set(key, cell);
        }
        for (const b of cell) {
          candidates++;
          const g = b.geometry;
          if (
            f.minX > g.maxX ||
            g.minX > f.maxX ||
            f.minY > g.maxY ||
            g.minY > f.maxY
          )
            continue;
          if (
            Math.floor(Math.max(f.minX, g.minX) / 32) === x &&
            Math.floor(Math.max(f.minY, g.minY) / 32) === y
          )
            pairs.push(b.id * entries.length + a.id);
        }
        cell.push(a);
      }
    }
  }
  return { pairs, candidates };
}

export async function measureRegression(server) {
  const {
    Engine,
    Actor,
    Transform,
    Collider,
    CollisionWorld,
    GridView,
    TileGeometry,
  } = await server.ssrLoadModule("/packages/runtime/src/index.ts");
  const { sortForSweep, byX } = await server.ssrLoadModule(
    "/packages/collision-world/src/sweep.ts",
  );
  const results = [],
    comparison = [];
  for (const [name, columns, gap, count] of [
    ["row", 1000, 20, 1000],
    ["column", 1, 20, 1000],
    ["board", 40, 20, 1000],
    ["overlap", 40, 12, 1000],
    ["dense", 1, 0, 100],
  ]) {
    const entries = Array.from({ length: count }, (_, id) => {
      const x = (id % columns) * gap,
        y = Math.floor(id / columns) * gap;
      return {
        id,
        geometry: { minX: x - 8, minY: y - 8, maxX: x + 8, maxY: y + 8 },
      };
    });
    const fixed = (rows) => {
      rows.sort(byX);
      return false;
    };
    const expected = sweep(entries, fixed).pairs.sort((a, b) => a - b);
    for (const [strategy, run] of [
      ["fixed-x", () => sweep(entries, fixed)],
      ["adaptive", () => sweep(entries, sortForSweep)],
      ["grid-32", () => bins(entries)],
    ]) {
      const { pairs, candidates } = run();
      assert.deepEqual(
        pairs.sort((a, b) => a - b),
        expected,
        `${name}: ${strategy} pair mismatch`,
      );
      comparison.push({
        ...sample(name, run, 30),
        strategy,
        candidates,
        overlaps: pairs.length,
      });
    }
    if (gap !== 20) continue;
    const engine = new Engine({ seed: 42 }),
      world = new CollisionWorld(engine.scene);
    try {
      for (const { geometry: g } of entries) {
        const actor = engine.scene.add(new Actor());
        actor.add(new Transform({ x: g.minX + 8, y: g.minY + 8 }));
        actor.add(new Collider({ width: 16, height: 16 }));
      }
      const row = sample(`1000 separated ${name}`, () => engine.step(1 / 60));
      const stats = world.diagnostics;
      assert.equal(stats.colliders, count);
      assert.equal(stats.contacts, 0);
      assert.equal(stats.narrowTests, 0);
      assert.ok(
        stats.candidates <= (name === "board" ? 12000 : 0),
        `${name}: ${stats.candidates} candidates`,
      );
      results.push({ ...row, ...stats });
    } finally {
      engine.dispose();
    }
  }
  let reads = 0;
  const view = new GridView(
    {
      width: 128,
      height: 128,
      get(x, y) {
        reads++;
        return x + y;
      },
    },
    TileGeometry.square({ width: 1 }),
    () => ({ value: 0 }),
  );
  const cells = Array.from({ length: 16 }, (_, i) => ({ x: i * 8, y: i * 7 }));
  const update = (item, value) => {
    item.value = value;
  };
  for (const [name, budget, refresh] of [
    ["full", 16384, () => view.refresh(update)],
    ["sparse", 16, () => view.refreshCells(cells, update)],
  ]) {
    const row = sample(`GridView ${name}`, refresh);
    reads = 0;
    refresh();
    assert.equal(reads, budget);
    results.push({ ...row, reads });
  }
  return { results, comparison };
}

/** Use medians on comparable machines only. CI relies on work counts. */
export function compareBaseline(report, baseline) {
  for (const key of ["node", "cpu", "platform", "arch"])
    assert.equal(
      report.environment[key],
      baseline.environment[key],
      `different ${key}`,
    );
  for (const row of report.results) {
    const previous = baseline.results.find((r) => r.workload === row.workload);
    assert.ok(
      previous &&
        Number.isFinite(previous.milliseconds.p50) &&
        previous.milliseconds.p50 >= 0,
      `missing baseline: ${row.workload}`,
    );
    const before = previous.milliseconds.p50,
      after = row.milliseconds.p50;
    assert.ok(
      after <= before * 1.5 + 0.05,
      `${row.workload}: p50 ${before} -> ${after} ms`,
    );
  }
}
