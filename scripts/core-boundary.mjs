import path from "node:path";
import { layers, sdkSource } from "./sdk-packages.mjs";

// Type imports have to work from installed declarations, too.
export function validatePortableDependency(
  name,
  root,
  file,
  specifier,
  paths = path,
) {
  const fail = () => {
    throw new Error(`CORE_BOUNDARY: ${name}: ${file}: ${specifier}`);
  };
  if (!Object.hasOwn(layers, name) || name === "web") fail();
  const inside = (target) => {
    const rel = paths.relative(root, target);
    if (!rel || paths.isAbsolute(rel) || rel.split(/[\\/]/)[0] === "..") fail();
    return rel;
  };
  inside(file);
  const target = sdkSource(specifier);
  if (target && layers[name].includes(target)) return;
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) fail();
  const local = inside(paths.resolve(paths.dirname(file), specifier)).replace(
    /\.(?:ts|js)$/,
    "",
  );
  if (
    local === "index" ||
    (name === "pointer" &&
      local === "pointer-routing" &&
      paths.basename(file) !== "index.ts")
  )
    fail();
}
