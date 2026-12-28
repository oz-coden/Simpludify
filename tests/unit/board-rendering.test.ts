import {
  Box,
  Circle,
  Grid,
  GridView,
  Renderable,
  TileGeometry,
  Transform,
} from "@simpludify/runtime";
import { expect, it } from "vitest";

it("composes centered shapes with ordinary components", () => {
  const box = Box({ x: 1, y: 2, width: 8, height: 12, color: 0, zIndex: 4 });
  const disc = Circle({ radius: 3, visible: false });
  expect(box.transform).toBe(box.require(Transform.type));
  expect(box.transform).toMatchObject({ x: 1, y: 2 });
  expect(box.visual).toMatchObject({
    source: { shape: "box" },
    width: 8,
    height: 12,
    color: 0,
    zIndex: 4,
  });
  expect(disc.visual).toBe(disc.require(Renderable.type));
  expect(disc.visual).toMatchObject({
    source: { shape: "circle" },
    width: 6,
    height: 6,
    visible: false,
  });
  expect(() => Circle({ radius: -1 })).toThrow();
  expect(() => Box({ width: 0, height: 3 })).toThrow();
});
for (const geometry of [
  TileGeometry.square({ width: 8 }),
  TileGeometry.diamond({ width: 8 }),
  TileGeometry.triangle({ width: 8 }),
  TileGeometry.hex({ radius: 8 }),
]) {
  it(`places, picks and refreshes a finite ${geometry.kind} grid`, () => {
    const model = new Grid(3, 2, 0);
    const origin = { x: 10, y: -30 };
    const view = new GridView(
      model,
      geometry,
      (center) => ({ center, value: 0 }),
      origin,
    );
    origin.x = 0;
    model.set(2, 1, 9);
    view.refresh((item, value, x, y) => {
      expect(view.pick(item.center)).toEqual({ x, y, space: "tile" });
      item.value = value;
    });
    expect(view.at(2, 1).value).toBe(9);
    expect(view.pick({ x: 500, y: 500 })).toBeUndefined();
    expect(() => view.at(3, 0)).toThrow();
  });
}
