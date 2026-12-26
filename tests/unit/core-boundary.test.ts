import { expect, it } from "vitest";
// @ts-expect-error JavaScript tooling module.
import { validatePortableDependency } from "../../scripts/core-boundary.mjs";
// @ts-expect-error JavaScript tooling module.
import { dependencyOrder, sdkNames } from "../../scripts/sdk-packages.mjs";

it("rejects host imports, internal paths, reverse edges and cycles through entry points", () => {
  for (const [name, specifier] of [
    ["foundation", "node:fs"],
    ["scene", "pixi.js"],
    ["scene", "@simpludify/input"],
    ["scene", "@simpludify/web"],
    ["gameplay", "@simpludify/core"],
    ["ui", "@simpludify/runtime"],
    ["input", "@simpludify/pointer"],
    ["input", "@simpludify/ui"],
    ["tilemap", "@simpludify/collision"],
    ["graphics", "@simpludify/scene/src/actor"],
    ["core", "@simpludify/gameplay/private"],
    ["pointer", "./pointer-routing"],
    ["input", "./index"],
    ["runtime", "../../web/src/game"],
  ] as const)
    expect(() =>
      validatePortableDependency(
        name,
        "/repo/src",
        "/repo/src/module.ts",
        specifier,
      ),
    ).toThrow("CORE_BOUNDARY");
});
it("permits public contracts in the direction of dependency", () => {
  for (const [name, specifier] of [
    ["core", "@simpludify/gameplay/presets"],
    ["scene", "@simpludify/foundation"],
    ["pointer", "./pointer-routing"],
    ["collision", "@simpludify/tilemap"],
  ] as const)
    expect(() =>
      validatePortableDependency(
        name,
        "/repo/src",
        "/repo/src/index.ts",
        specifier,
      ),
    ).not.toThrow();
});
it("keeps independently usable packages free of host and unrelated features", () => {
  expect(dependencyOrder(["web"])).toHaveLength(sdkNames.length);
  expect(dependencyOrder(["gameplay"])).toEqual(["gameplay"]);
  expect(dependencyOrder(["ui"])).toEqual(["foundation", "ui"]);
  expect(dependencyOrder(["animation"])).toEqual([
    "foundation",
    "scene",
    "graphics",
    "animation",
  ]);
  for (const name of ["runtime", "input", "motion", "collision", "tilemap"])
    expect(dependencyOrder([name])).not.toContain("ui");
  expect(() => dependencyOrder(["unknown"])).toThrow();
});
