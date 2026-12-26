// Explicit, dependency-first release set. A new workspace cannot publish itself.
// This also defines allowed cross-package imports, including type dependencies.
export const layers = {
  foundation: [],
  gameplay: [],
  scene: ["foundation"],
  graphics: ["foundation", "scene"],
  ui: ["foundation"],
  input: ["foundation", "graphics", "scene"],
  pointer: ["foundation", "input", "ui"],
  motion: ["foundation", "graphics", "input", "scene"],
  animation: ["foundation", "graphics", "scene"],
  colliders: ["foundation", "graphics", "scene"],
  tilemap: ["colliders", "foundation", "graphics", "scene"],
  collision: ["colliders", "foundation", "graphics", "scene", "tilemap"],
  runtime: ["foundation", "graphics", "input", "scene"],
  core: [
    "animation",
    "collision",
    "foundation",
    "gameplay",
    "graphics",
    "input",
    "motion",
    "pointer",
    "runtime",
    "scene",
    "tilemap",
    "ui",
  ],
  web: [
    "core",
    "foundation",
    "graphics",
    "input",
    "pointer",
    "runtime",
    "scene",
    "tilemap",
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
