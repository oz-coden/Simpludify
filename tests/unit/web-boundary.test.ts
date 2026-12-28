import { join, resolve } from "node:path";
import { createVirtualFileSystem } from "typescript/unstable/fs";
import { API } from "typescript/unstable/sync";
import { expect, it } from "vitest";
// @ts-expect-error The architecture validator is a JavaScript tooling module.
import * as graph from "../../scripts/module-graph.mjs";

const { rejectCycles, validateWebDependency } = graph;
const root = resolve("packages/web/src");
it("limits native dependencies and keeps host services independent of Pixi and Game", () => {
  for (const [from, to] of [
    ["canvas-mirror", "./canvas-paint"],
    ["canvas-mirror", "pixi.js"],
    ["canvas-button", "./canvas-visual"],
    ["canvas-paint", "./canvas-native"],
    ["canvas-frame", "./canvas-mirror"],
    ["canvas-visual", "pixi.js"],
    ["navigation", "./presentation"],
    ["scene-session", "./game"],
    ["game-clock", "./renderer"],
    ["renderer-port", "./canvas-visual"],
    ["presentation", "pixi.js"],
    ["game", "node:fs"],
    ["game", "@simpludify/core"],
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
    ["canvas-visual", "./canvas-paint"],
    ["canvas-mirror", "./canvas-frame"],
    ["canvas-measure", "pixi.js"],
    ["game", "./renderer"],
    ["presentation", "./renderer-port"],
    ["navigation", "./scene-session"],
    ["renderer", "pixi.js"],
    ["scene-session", "@simpludify/scene"],
    ["index", "@simpludify/runtime"],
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

it("reads literal dependencies and distinguishes erased types from modules with side effects", () => {
  const base = resolve("test-results/dependency-probe").replaceAll("\\", "/");
  const config = `${base}/tsconfig.json`;
  const source = `${base}/source.ts`;
  const invalid = `${base}/invalid.ts`;
  const fs = createVirtualFileSystem({
    [config]:
      '{"compilerOptions":{"noLib":true,"types":[],"verbatimModuleSyntax":true}}',
    [source]: `
      // import "./ignored"
      import "./side";
      import type { A } from "./a";
      import { type B } from "./b";
      export type { C } from "./c";
      export { type D } from "./d";
      type E = import("./e").E;
      const lazy = () => import("./f");
      require("./g");
    `,
    [invalid]: "const lazy = (path: string) => import(path);",
  });
  const api = new API({ cwd: process.cwd(), fs });
  try {
    const snapshot = api.updateSnapshot({
      openProjects: [config],
      openFiles: [source, invalid],
    });
    try {
      const project = snapshot.getDefaultProjectForFile(source);
      if (!project) throw new Error("Missing dependency probe project");
      const { program } = project;
      expect(graph.dependencies(program.getSourceFile(source))).toEqual([
        { specifier: "./side", typeOnly: false },
        { specifier: "./a", typeOnly: true },
        { specifier: "./b", typeOnly: false },
        { specifier: "./c", typeOnly: true },
        { specifier: "./d", typeOnly: false },
        { specifier: "./e", typeOnly: true },
        { specifier: "./f", typeOnly: false },
        { specifier: "./g", typeOnly: false },
      ]);
      expect(() => graph.dependencies(program.getSourceFile(invalid))).toThrow(
        "DYNAMIC_DEPENDENCY",
      );
    } finally {
      snapshot.dispose();
    }
  } finally {
    api.close();
  }
});
