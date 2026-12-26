// Explicit, dependency-first release set. A new workspace cannot publish itself.
// This also defines allowed cross-package imports, including type dependencies.
export const layers = {
  foundation: [],
  grid: [],
  random: [],
  gameplay: [],
  history: [],
  network: [],
  pathfinding: [],
  persistence: [],
  session: [],
  simulation: [],
  validation: [],
  time: ["foundation"],
  scene: ["foundation", "time"],
  spatial: ["foundation", "scene"],
  graphics: ["foundation", "scene", "spatial"],
  ui: ["foundation", "time"],
  input: ["foundation", "scene", "spatial"],
  pointer: ["foundation", "input", "ui"],
  motion: ["foundation", "scene", "spatial"],
  animation: ["foundation", "graphics", "scene", "time"],
  character: ["graphics", "motion", "scene", "spatial"],
  colliders: ["foundation", "scene", "spatial"],
  tilemap: ["colliders", "foundation", "graphics", "grid", "scene", "spatial"],
  "collision-world": ["colliders", "foundation", "scene", "spatial", "tilemap"],
  runtime: ["foundation", "input", "random", "scene", "spatial"],
  core: [
    "animation",
    "character",
    "collision-world",
    "foundation",
    "gameplay",
    "graphics",
    "grid",
    "history",
    "input",
    "motion",
    "network",
    "pathfinding",
    "persistence",
    "pointer",
    "random",
    "runtime",
    "scene",
    "session",
    "simulation",
    "spatial",
    "tilemap",
    "time",
    "ui",
    "validation",
  ],
  web: [
    "core",
    "foundation",
    "graphics",
    "input",
    "pointer",
    "runtime",
    "scene",
    "spatial",
    "tilemap",
    "time",
    "ui",
  ],
};
export const sdkNames = Object.keys(layers);

export function dependencyOrder(requested = sdkNames) {
  const sorted = new Set();
  const active = new Set();
  function visit(name) {
    if (!Object.hasOwn(layers, name))
      throw new Error(`Unknown SDK package: ${name}`);
    if (active.has(name))
      throw new Error(`SDK_CYCLE: ${[...active, name].join(" -> ")}`);
    if (sorted.has(name)) return;
    active.add(name);
    for (const dep of layers[name]) visit(dep);
    active.delete(name);
    sorted.add(name);
  }
  for (const name of requested) visit(name);
  return [...sorted];
}

export function sdkSource(specifier) {
  if (specifier === "@simpludify/gameplay/presets") return "gameplay";
  const name = /^@simpludify\/([a-z-]+)$/.exec(specifier)?.[1];
  return Object.hasOwn(layers, name) ? name : undefined;
}
