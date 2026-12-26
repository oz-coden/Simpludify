import { readdirSync } from "node:fs";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { SyntaxKind as K } from "typescript/unstable/ast";
import { API } from "typescript/unstable/sync";
import { validatePortableDependency } from "./core-boundary.mjs";
import { layers, sdkNames, sdkSource } from "./sdk-packages.mjs";

const pixiModules = new Set([
  "renderer",
  "asset-loaders",
  "shared-images",
  "pixi-ui-cleanup",
  "canvas-paint",
  "canvas-measure",
  "virtual-input-visual",
  "renderable-visual",
  "tilemap-visual",
  "geometry-tilemap-visual",
]);
// The coordinator is the only point that sees both presentation adapters.
const canvasImports = new Map([
  [
    "canvas-visual",
    [
      "canvas-frame",
      "canvas-mirror",
      "canvas-measure",
      "canvas-paint",
      "renderer-port",
    ],
  ],
  ["canvas-frame", []],
  ["canvas-measure", ["canvas-frame"]],
  ["canvas-paint", ["canvas-frame"]],
  ["canvas-mirror", ["canvas-frame", "canvas-native", "canvas-button"]],
  ["canvas-button", ["ui-keyboard"]],
  ["canvas-native", []],
]);
const hostModules = new Set([
  "game",
  "navigation",
  "scene-session",
  "game-clock",
  "game-view",
  "presentation",
  "renderer-port",
  "host-lifetime",
  "game-input",
]);

export function validateWebDependency(root, file, specifier) {
  const from = basename(file, ".ts");
  const fail = () => {
    throw new Error(`WEB_BOUNDARY: ${file}: ${specifier}`);
  };
  const sdk = sdkSource(specifier);
  if (sdk && layers.web.includes(sdk) && (sdk !== "core" || from === "index"))
    return;
  if (specifier === "pixi.js" && pixiModules.has(from)) return;
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) fail();
  const target = relative(root, resolve(dirname(file), specifier));
  if (!target || target.split(sep)[0] === ".." || isAbsolute(target)) fail();
  const to = target.replace(/\.(?:js|ts)$/, "");
  // Assembly happens at the public entry and Game. No other module can reach back into them.
  if (to === "index" || (to === "game" && from !== "index")) fail();
  if (canvasImports.has(from) && !canvasImports.get(from).includes(to)) fail();
  if (
    hostModules.has(from) &&
    from !== "game" &&
    (pixiModules.has(to) || canvasImports.has(to))
  )
    fail();
  if (
    pixiModules.has(from) &&
    hostModules.has(to) &&
    to !== "renderer-port" &&
    to !== "host-lifetime"
  )
    fail();
  if (from === "renderer-port" && to !== "world-mask") fail();
  if (
    from === "navigation" &&
    !["scene-session", "assets", "host-lifetime"].includes(to)
  )
    fail();
}

// Parse the same TypeScript source as the type check. A type import still has to obey
// package boundaries, but it creates no runtime edge.
export function dependencies(source) {
  const imports = [];
  const record = (node, typeOnly = false) => {
    if (
      node?.kind !== K.StringLiteral &&
      node?.kind !== K.NoSubstitutionTemplateLiteral
    )
      throw new Error(`DYNAMIC_DEPENDENCY: ${source.fileName}`);
    imports.push({ specifier: node.text, typeOnly });
  };
  function visit(node) {
    switch (node.kind) {
      case K.ImportDeclaration: {
        // With verbatimModuleSyntax, import { type T } still evaluates the module.
        record(
          node.moduleSpecifier,
          node.importClause?.phaseModifier === K.TypeKeyword,
        );
        return;
      }
      case K.ExportDeclaration:
        if (node.moduleSpecifier) record(node.moduleSpecifier, node.isTypeOnly);
        return;
      case K.ImportType:
        record(node.argument.literal, true);
        break;
      case K.ExternalModuleReference:
        record(node.expression);
        return;
      case K.CallExpression:
        if (
          node.expression.kind === K.ImportKeyword ||
          (node.expression.kind === K.Identifier &&
            node.expression.text === "require")
        )
          record(node.arguments[0]);
        break;
    }
    node.forEachChild(visit);
  }
  visit(source);
  return imports;
}

export function rejectCycles(graph, packageName) {
  const visited = new Set(),
    visiting = new Set();
  function visit(file, chain = []) {
    if (visiting.has(file))
      throw new Error(`${packageName}_CYCLE: ${[...chain, file].join(" -> ")}`);
    if (visited.has(file)) return;
    visiting.add(file);
    for (const next of graph.get(file) ?? []) visit(next, [...chain, file]);
    visiting.delete(file);
    visited.add(file);
  }
  for (const file of graph.keys()) visit(file);
}

function validatePackage(program, name) {
  const root = resolve("packages", name, "src");
  const files = new Set(
    readdirSync(root, { recursive: true })
      .filter((file) => file.endsWith(".ts"))
      .map((file) => join(root, file)),
  );
  const graph = new Map();
  const imports = new Set();
  for (const file of files) {
    const source = program.getSourceFile(file);
    if (!source) throw new Error(`Unchecked module: ${file}`);
    const edges = [];
    for (const { specifier, typeOnly } of dependencies(source)) {
      if (name === "web") validateWebDependency(root, file, specifier);
      else validatePortableDependency(name, root, file, specifier);
      const sdk = sdkSource(specifier);
      if (sdk) imports.add(sdk);
      if (typeOnly || !specifier.startsWith(".") || specifier.endsWith(".css"))
        continue;
      const path = resolve(dirname(file), specifier).replace(
        /\.(?:ts|js)$/,
        "",
      );
      const target = files.has(`${path}.ts`)
        ? `${path}.ts`
        : join(path, "index.ts");
      if (!files.has(target))
        throw new Error(
          `Unresolved internal dependency: ${file} -> ${specifier}`,
        );
      edges.push(target);
    }
    graph.set(file, edges);
  }
  for (const dep of layers[name])
    if (!imports.has(dep))
      throw new Error(`Unused dependency: ${name} -> ${dep}`);
  rejectCycles(graph, name.toUpperCase());
  console.log(
    `${name}: ${files.size} modules, ${[...graph.values()].reduce((count, edges) => count + edges.length, 0)} runtime edges`,
  );
}

export function validateModules() {
  const api = new API({ cwd: process.cwd() });
  try {
    const entry = resolve("packages/web/src/index.ts");
    const snapshot = api.updateSnapshot({
      openProjects: [resolve("tsconfig.json")],
      openFiles: [entry],
    });
    try {
      const { program } = snapshot.getDefaultProjectForFile(entry);
      for (const name of sdkNames) validatePackage(program, name);
    } finally {
      snapshot.dispose();
    }
  } finally {
    api.close();
  }
}
