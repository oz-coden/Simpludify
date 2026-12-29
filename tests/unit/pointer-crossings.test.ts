import { pointerCrossings } from "@simpludify/pointer";
import { screenPoint, worldPoint } from "@simpludify/runtime";
import { expect, it } from "vitest";

const from = {
  pointerId: 1,
  screen: screenPoint(0, 10),
  world: worldPoint(40, 5),
  time: 2,
};
const to = {
  pointerId: 1,
  screen: screenPoint(80, 30),
  world: worldPoint(80, 15),
  time: 3,
};
const vertical = { axis: "x", lines: [0, 20, 40, 80, 90] } as const;

it("finds a fast drag's skipped lines in travel order in both spaces", () => {
  const hits = pointerCrossings(from, to, vertical);
  expect(hits.map((h) => h.index)).toEqual([1, 2, 3]);
  expect(hits[0]).toEqual({
    index: 1,
    fraction: 0.25,
    pointerId: 1,
    screen: screenPoint(20, 15),
    world: worldPoint(50, 7.5),
    time: 2.25,
  });
  expect(hits[2]).toMatchObject({ ...to, fraction: 1 });
  const reverse = pointerCrossings(to, { ...from, time: 4 }, vertical);
  expect(reverse.map((h) => [h.index, h.time])).toEqual([
    [2, 3.5],
    [1, 3.75],
    [0, 4],
  ]);
});

it("counts shared endpoints only once and supports tied or missing timestamps", () => {
  const options = { space: "world", axis: "y", lines: [10, 15] } as const;
  const [middle] = pointerCrossings(from, { ...to, time: 2 }, options);
  if (!middle) throw Error("missing crossing");
  expect(middle.time).toBe(2);
  expect(pointerCrossings(middle, to, options).map((h) => h.index)).toEqual([
    1,
  ]);
  expect(pointerCrossings(middle, middle, options)).toEqual([]);
  const unstamped = { pointerId: 1, screen: from.screen, world: from.world };
  expect(pointerCrossings(unstamped, to, options)[0]).not.toHaveProperty(
    "time",
  );
  expect(pointerCrossings(from, to, { axis: "y", lines: [] })).toEqual([]);
});

it("rejects mixed pointers, reversed time, invalid coordinates and ambiguous line order", () => {
  for (const sample of [
    { ...to, pointerId: 2 },
    { ...to, time: 1 },
    { ...to, time: NaN },
    { ...to, screen: { ...to.screen, x: Infinity } },
  ])
    expect(() => pointerCrossings(from, sample, vertical)).toThrow();
  for (const lines of [[1, 1], [4, 2], [NaN], [Infinity]])
    expect(() => pointerCrossings(from, to, { axis: "x", lines })).toThrow();
});

it("keeps fractional tied timestamps and unchanged coordinates exact across chained segments", () => {
  const a = { ...from, time: 0.1, screen: screenPoint(0, 0.1) };
  const b = { ...to, time: 0.1, screen: screenPoint(5, 0.1) };
  const options = { axis: "x", lines: [1, 4] } as const;
  const [first] = pointerCrossings(a, b, options);
  if (!first) throw Error("missing crossing");
  expect(first.time).toBe(0.1);
  expect(first.screen.y).toBe(0.1);
  expect(pointerCrossings(first, b, options).map((h) => h.index)).toEqual([1]);
});
