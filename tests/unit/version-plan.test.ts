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
it("updates independent packages and optionally follows consumers", () => {
  expect(planVersions(current, ["patch", "grid"])).toEqual({
    ...current,
    grid: "0.1.1",
  });
  expect(planVersions(current, ["grid=0.1.1", "--dependents"])).toEqual({
    ...current,
    grid: "0.1.1",
    tilemap: "0.1.1",
    "collision-world": "0.1.1",
    runtime: "0.1.1",
    web: "0.4.1",
  });
  expect(
    planVersions(current, ["random=0.2.0", "core=0.5.0", "release=0.6.0"]),
  ).toEqual({
    ...current,
    random: "0.2.0",
    core: "0.5.0",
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
it("propagates incompatible transitions for opt-in dependent releases", () => {
  expect(planVersions(current, ["minor", "grid", "--dependents"])).toEqual({
    ...current,
    grid: "0.2.0",
    tilemap: "0.2.0",
    "collision-world": "0.2.0",
    runtime: "0.2.0",
    web: "0.5.0",
  });
  expect(
    planVersions({ ...current, web: "1.2.3" }, [
      "runtime=0.2.0",
      "--dependents",
    ]).web,
  ).toBe("2.0.0");
  expect(
    planVersions(current, ["runtime=0.2.0", "web=0.4.1", "--dependents"]).web,
  ).toBe("0.4.1");
});
