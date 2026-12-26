import path from "node:path";

// Runtime dependencies flow toward data/lifecycle modules. Scene's input ownership
// identity is type-only; it must not instantiate Action or device implementations.
const allowed = {
  foundation: ["foundation"],
  scene: ["scene", "foundation"],
  graphics: ["graphics", "scene", "foundation"],
  interaction: ["interaction", "scene", "ui", "foundation"],
  ui: ["ui", "foundation"],
  animation: ["animation", "scene", "graphics", "foundation"],
  game: ["game", "scene", "graphics", "interaction", "foundation"],
  runtime: ["runtime", "scene", "graphics", "interaction", "foundation"],
};
export function validateCoreDependency(
  core,
  file,
  specifier,
  typeOnly = false,
  paths = path,
) {
  const { dirname, isAbsolute, relative, resolve } = paths;
  const fail = () => {
    throw new Error(`CORE_BOUNDARY: ${file}: ${specifier}`);
  };
  if (!specifier.startsWith(".")) fail();
  const fromRel = relative(resolve(core), resolve(file));
  const targetRel = relative(resolve(core), resolve(dirname(file), specifier));
  if (!fromRel || !targetRel || isAbsolute(fromRel) || isAbsolute(targetRel))
    fail();
  const from = fromRel.split(/[\\/]+/);
  const target = targetRel.split(/[\\/]+/);
  if (target[0] === ".." || from[0] === "..") fail();
  // Root files are public export aggregators. Internal modules import concrete files.
  if (from.length === 1) return;
  if (target.length === 1) fail();
  // A Scene channel, receiver or input adapter must never depend on the router.
  if (
    target[0] === "interaction" &&
    /^pointer-routing(\.[jt]s)?$/.test(target[1])
  )
    fail();
  if (from[0] === "interaction" && target[0] === "graphics" && typeOnly) return;
  if (from[0] === "scene" && target[0] === "interaction" && typeOnly) return;
  if (!Object.hasOwn(allowed, from[0]) || !allowed[from[0]].includes(target[0]))
    fail();
}
