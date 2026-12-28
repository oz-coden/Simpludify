import {
  DiamondProjection,
  GeometryTilemap,
  Grid,
  TileGeometry,
} from "@simpludify/runtime";
import { expect, it } from "vitest";

it("projects fractional positions independently of the drawing origin and rounds only for picking", () => {
  const p = new DiamondProjection({ width: 64 });
  expect([p.width, p.height]).toEqual([64, 32]);
  expect(Object.isFrozen(p)).toBe(true);
  expect(p.project(0, 0)).toEqual({ x: 0, y: 0 });
  expect(p.project(1, 0)).toEqual({ x: 32, y: 16 });
  expect(p.project(0, 1)).toEqual({ x: -32, y: 16 });
  for (const [x, y] of [
    [-11.25, 6.125],
    [0.125, -0.25],
    [2.25, 3.875],
  ] as const) {
    const v = p.project(x, y);
    expect(p.unproject(v.x, v.y)).toEqual({ x, y });
    expect(p.worldToTile(v.x, v.y)).toEqual({
      space: "tile",
      x: Math.floor(x),
      y: Math.floor(y),
    });
  }
});
it("owns shared corners before clipping, including negative coordinates", () => {
  const g = TileGeometry.diamond({ width: 30, height: 11 });
  expect(g.vertices(0, 0)).toEqual([
    { x: 0, y: 0 },
    { x: 15, y: 5.5 },
    { x: 0, y: 11 },
    { x: -15, y: 5.5 },
  ]);
  expect(g.worldToTile(0, 0)).toMatchObject({ x: -1, y: -1 });
  expect(g.worldToTile(0, 11)).toMatchObject({ x: 0, y: 0 });
  expect(g.worldToTile(0, 11 + 1e-6)).toMatchObject({ x: 1, y: 1 });
  const m = new GeometryTilemap({
    geometry: g,
    tiles: new Grid(2, 13, null),
    x: 260,
    y: -80,
  });
  expect(m.worldToTile(260, -80)).toBeUndefined();
  for (const [x, y] of [
    [0, 12],
    [1, 0],
    [1, 12],
    [0, 0],
  ] as const) {
    const c = m.tileToWorld(x, y, { center: true });
    expect(m.worldToTile(c.x, c.y)).toMatchObject({ x, y });
  }
  m.dispose();
});
it("clips diamond candidates by both axes and retains touching fractional boundaries", () => {
  const p = new DiamondProjection({ width: 17.25, height: 9.3 });
  const limit = { x: -12, y: -15, width: 21, height: 30 };
  for (let i = -14; i <= 14; i++) {
    const start = p.project(-i + 0.5, i);
    const box = { ...start, width: Math.abs(i) + 0.25, height: 17 };
    const candidates = [...p.tilesInBounds(box, limit)];
    const expected = [];
    for (let y = -15; y < 15; y++)
      for (let x = -12; x < 9; x++) {
        const mid = p.project(x + 0.5, y + 0.5);
        if (
          mid.x - p.width / 2 <= box.x + box.width + 1e-9 &&
          mid.x + p.width / 2 >= box.x - 1e-9 &&
          mid.y - p.height / 2 <= box.y + box.height + 1e-9 &&
          mid.y + p.height / 2 >= box.y - 1e-9
        )
          expected.push({ space: "tile", x, y });
      }
    expect(candidates).toEqual(expected);
  }
  const huge = { x: -1e11, y: -1e11, width: 2e11, height: 2e11 };
  expect([
    ...p.tilesInBounds(huge, { x: 3, y: 4, width: 1, height: 1 }),
  ]).toEqual([{ space: "tile", x: 3, y: 4 }]);
  expect([...p.tilesInBounds({ ...huge, width: 0 })]).toEqual([]);
});
it("rejects invalid sizes, positions and index limits", () => {
  for (const width of [0, -1, Number.NaN, Infinity, Number.MIN_VALUE])
    expect(() => TileGeometry.diamond({ width })).toThrow();
  const p = new DiamondProjection({ width: 2 });
  expect(() => p.project(Infinity, 0)).toThrow();
  expect(() => p.unproject(0, NaN)).toThrow();
  expect(() => p.worldToTile(Number.MAX_VALUE, 0)).toThrow();
  const b = { x: 0, y: 0, width: 1, height: 1 };
  expect(() => [...p.tilesInBounds(b, { ...b, x: 0.25 })]).toThrow();
  expect(() => [
    ...p.tilesInBounds(b, { ...b, x: Number.MAX_SAFE_INTEGER, width: 2 }),
  ]).toThrow();
});
