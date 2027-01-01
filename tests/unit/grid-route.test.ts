import { findGridRoute, Grid, GridRouter } from "@simpludify/runtime";
import { expect, it } from "vitest";

const start = { x: 0, y: 0 },
  goal = { x: 2, y: 2 };
const options = { walkable: (tile: number) => tile === 0 };

it("keeps FIFO ties and excludes the origin, including empty paths", () => {
  const grid = new Grid(3, 3, 0),
    router = new GridRouter(grid);
  const path = router.find(start, goal, options);
  expect(path?.steps).toEqual([
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 2, y: 1 },
    goal,
  ]);
  expect(router.find(start, start, options)).toEqual({
    steps: [],
    cost: 0,
    visits: 1,
  });
  grid.set(1, 0, 1);
  expect(router.find(start, goal, { ...options, diagonal: true })?.cost).toBe(
    3,
  );
  grid.set(0, 1, 1);
  expect(router.find(start, goal, { ...options, diagonal: true })).toBeNull();
  grid.set(0, 0, 1);
  expect(router.find(start, start, options)).toBeNull();
  expect(path?.steps[0]).toEqual({ x: 1, y: 0 });
});
it("checks bounds and budgets, and releases the workspace on exceptions", () => {
  const g = new Grid(3, 3, 0),
    r = new GridRouter(g);
  expect(() => findGridRoute(g, { x: -1, y: 0 }, goal, options)).toThrow(
    RangeError,
  );
  expect(() => r.find(start, goal, { ...options, maxVisits: 1 })).toThrow(
    RangeError,
  );
  expect(() =>
    r.find(start, goal, { walkable: () => !!r.find(start, start, options) }),
  ).toThrow(/re-enter/);
  expect(r.find(start, goal, { ...options, diagonal: true })?.cost).toBe(2);
});
it("matches exhaustive breadth-first distances across all 3x3 obstacle patterns", () => {
  const grid = new Grid(3, 3, 0),
    r = new GridRouter(grid);
  for (let bits = 0; bits < 512; bits++) {
    grid.forEach((_, x, y) => {
      grid.set(x, y, (bits >> (y * 3 + x)) & 1);
    });
    for (const diagonal of [false, true]) {
      const opts = { ...options, diagonal };
      const a = r.find(start, goal, opts),
        b = r.find(start, goal, { ...opts, algorithm: "bfs" });
      expect(a?.cost).toBe(b?.cost);
      if (a) expect(a.steps.length).toBe(a.cost);
    }
  }
});
it("supports costs beyond 16 bits", () => {
  const grid = new Grid(65538, 1, 0);
  expect(findGridRoute(grid, start, { x: 65537, y: 0 }, options)?.cost).toBe(
    65537,
  );
});
