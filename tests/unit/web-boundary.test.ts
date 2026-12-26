import { join, resolve } from "node:path";
import { expect, it } from "vitest";
// @ts-expect-error The architecture validator is a JavaScript tooling module.
import * as graph from "../../scripts/module-graph.mjs";

const { rejectCycles, validateWebDependency } = graph;
const root = resolve("packages/web/src");
it("limits native dependencies and keeps host services independent of Pixi and Game", () => {
  for (const [from, to] of [
    ["navigation", "./presentation"],
    ["scene-session", "./game"],
    ["game-clock", "./renderer"],
    ["renderer-port", "./canvas-visual"],
    ["presentation", "pixi.js"],
    ["game", "node:fs"],
    ["game", "electron"],
    ["renderer", "./game-view"],
    ["game", "../src-other/index"],
    ["assets", "./index"],
    ["game", "@simpludify/core/src/scene/scene"],
  ] as const)
    expect(() =>
      validateWebDependency(root, join(root, `${from}.ts`), to),
    ).toThrow("WEB_BOUNDARY");
  for (const [from, to] of [
    ["game", "./renderer"],
    ["presentation", "./renderer-port"],
    ["navigation", "./scene-session"],
    ["renderer", "pixi.js"],
    ["scene-session", "@simpludify/core"],
  ] as const)
    expect(() =>
      validateWebDependency(root, join(root, `${from}.ts`), to),
    ).not.toThrow();
});
it("rejects runtime cycles while allowing multiple modules to use a shared dependency", () => {
  const edges = new Map([
    ["entry", ["one", "two"]],
    ["one", ["shared"]],
    ["two", ["shared"]],
  ]);
  expect(() => rejectCycles(edges, "WEB")).not.toThrow();
  edges.set("shared", ["one"]);
  expect(() => rejectCycles(edges, "WEB")).toThrow(
    "WEB_CYCLE: entry -> one -> shared -> one",
  );
});
