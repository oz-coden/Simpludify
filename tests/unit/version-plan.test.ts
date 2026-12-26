import { expect, it } from "vitest";
// @ts-expect-error Build tools are native ESM.
import { sdkNames } from "../../scripts/sdk-packages.mjs";
// @ts-expect-error Build tools are native ESM.
import { planVersions } from "../../scripts/version-plan.mjs";

const current = {
  ...Object.fromEntries(sdkNames.map((n: string) => [n, "0.1.0"])),
  release: "0.4.0",
  core: "0.4.0",
  web: "0.4.0",
};
it("only changes published pins along reverse dependencies", () => {
  expect(planVersions(current, ["grid=0.1.1"])).toEqual({
    ...current,
    grid: "0.1.1",
    tilemap: "0.1.1",
    "collision-world": "0.1.1",
    core: "0.4.1",
    web: "0.4.1",
  });
  expect(
    planVersions(current, ["random=0.2.0", "core=0.5.0", "release=0.6.0"]),
  ).toEqual({
    ...current,
    random: "0.2.0",
    runtime: "0.1.1",
    core: "0.5.0",
    web: "0.4.1",
    release: "0.6.0",
  });
  expect(planVersions(current, ["release=0.4.1"])).toEqual({
    ...current,
    release: "0.4.1",
  });
});
it("rejects ambiguous or decreasing assignments before writing", () => {
  for (const args of [
    [],
    ["grid=0.1.0"],
    ["grid=00.2.0"],
    ["grid=0.2.0", "grid=0.3.0"],
    ["missing=1.0.0"],
    ["release=0.3.9"],
  ])
    expect(() => planVersions(current, args)).toThrow();
});
