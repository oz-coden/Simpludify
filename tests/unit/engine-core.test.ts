import { createHeadlessEngine, Engine } from "@simpludify/core";
import {
  createDefaultEngine,
  GeometryTilemap,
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
