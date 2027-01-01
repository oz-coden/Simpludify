import {
  Actor,
  Collider,
  CollisionResponse,
  CollisionWorld,
  Scene,
  Transform,
  VisibilityCache,
  visibilityPolygon,
} from "@simpludify/runtime";
import { expect, it, vi } from "vitest";

const origin = { x: 0, y: 0 };
it("clips rays at a real wall, respects filters and samples both sides of the angle seam", () => {
  const scene = new Scene("vision"),
    world = new CollisionWorld(scene);
  const wall = scene.add(new Actor());
  wall.add(new Transform({ x: 5, y: 0 }));
  wall.add(
    new Collider({ width: 2, height: 4, response: CollisionResponse.Solid }),
  );
  const options = {
    samples: 4,
    corners: [
      { x: -1, y: 0 },
      { x: 100, y: 1 },
    ],
  };
  const outline = visibilityPolygon(world, origin, 10, options);
  expect(outline.length).toBe(6);
  expect(outline.some((p) => p.x === 4 && p.y === 0)).toBe(true);
  const angles = outline.map((p) => Math.atan2(p.y, p.x));
  expect(angles).toEqual([...angles].sort((a, b) => a - b));
  expect(
    visibilityPolygon(world, origin, 10, {
      samples: 4,
      raycast: { targets: "tiles" },
    })[2]?.x,
  ).toBe(10);
  scene.dispose();
});
it("caches one observer by value, recomputes on movement, range or blocker revision", () => {
  const world = { raycast: vi.fn(() => undefined) },
    p = { ...origin };
  const c = new VisibilityCache(world, { samples: 8 });
  const a = c.sample(p, 3, 0);
  expect(c.sample({ ...p }, 3, 0)).toBe(a);
  expect(world.raycast).toHaveBeenCalledTimes(8);
  p.x = 2;
  c.sample(p, 3, 0);
  c.sample(p, 4, 0);
  c.sample(p, 4, 1);
  c.clear();
  c.sample(p, 4, 1);
  expect(world.raycast).toHaveBeenCalledTimes(40);
  expect(() => c.sample(p, -1, 1)).toThrow();
  expect(() => visibilityPolygon(world, p, 1, { samples: 2 })).toThrow();
  expect(() =>
    visibilityPolygon(world, p, 1, { corners: [{ x: NaN, y: 0 }] }),
  ).toThrow();
});
