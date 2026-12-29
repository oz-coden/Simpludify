import { createHeadlessEngine, Engine, Scene } from "@simpludify/core";
import {
  createDefaultEngine,
  GeometryTilemap,
  GridView,
  TileGeometry,
} from "@simpludify/runtime";
import { expect, it } from "vitest";

it("runs headlessly and tears down plugins once in reverse order", () => {
  const e = createHeadlessEngine();
  const events: number[] = [];
  e.use((engine) => engine.scene.onUpdate((dt) => events.push(dt)))
    .use(() => () => {
      events.push(1);
    })
    .use(() => () => {
      events.push(2);
      throw Error("failed teardown");
    });
  e.step(0.01);
  expect(e.snapshot().stepCount).toBe(1);
  expect(() => e.use(() => () => {})).toThrow();
  expect(() => e.dispose()).toThrow();
  e.dispose();
  expect(events).toEqual([0.01, 2, 1]);
});
it("uses the same engine for standard simulation", () => {
  const e = createDefaultEngine({ seed: 123 });
  expect(e).toBeInstanceOf(Engine);
  expect(e.snapshot().random).toBeDefined();
  e.dispose();
});
it("copies structural grids without requiring a shared Grid constructor", () => {
  let color = 123;
  const map = new GeometryTilemap({
    geometry: TileGeometry.square({ width: 16 }),
    tiles: { width: 1, height: 1, get: () => color },
  });
  color = 42;
  expect(map.get(0, 0)).toBe(123);
});

it("activates before an initial paused input pump resumes simulation", () => {
  const log: string[] = [];
  const e = new Engine({
    input: {
      beginStep() {
        e.resume();
      },
      clear() {},
      dispose() {},
    },
  });
  e.scene.onActivate(() => log.push("activate"));
  e.scene.after(0, () => log.push("timer"));
  e.scene.onUpdate(() => log.push(e.scene.state));
  e.pause();
  e.step(0);
  expect(log).toEqual(["activate", "timer", "active"]);
  e.dispose();
});

it("does not start stepping inside a plugin installer", () => {
  const e = createHeadlessEngine();
  e.use((engine) => {
    expect(() => engine.step(0)).toThrow();
    return () => {};
  });
  expect(e.stepCount).toBe(0);
  e.step(0);
  e.dispose();
});
it("limits deactivation to the subscriptions present at dispatch", () => {
  const e = new Engine();
  e.step(0);
  const old = e.scene;
  const log: number[] = [];
  old.onDeactivate(() => {
    log.push(1);
    if (log.length === 1) old.onDeactivate(() => log.push(2));
  });
  e.activate(new Scene("next"), { previous: "retain" });
  expect(log).toEqual([1]);
  e.activate(old);
  e.dispose();
  expect(log).toEqual([1, 1, 2]);
});
it("preserves the standard engine type in plugin setup", () => {
  const e = createDefaultEngine({ seed: 42 });
  e.use((engine) => {
    expect(engine.random).toBe(e.random);
    return () => {};
  });
  e.dispose();
});
it("reads live structural models with GridView", () => {
  let cell = 2;
  const view = new GridView(
    { width: 1, height: 1, get: () => cell },
    TileGeometry.square({ width: 10 }),
    () => ({ value: 0 }),
  );
  cell = 7;
  view.refresh((v, t) => {
    v.value = t;
  });
  expect(view.at(0, 0).value).toBe(7);
  expect(view.pick({ x: 3, y: 3 })).toMatchObject({ x: 0, y: 0 });
  expect(view.pick({ x: 16, y: 3 })).toBeUndefined();
});
