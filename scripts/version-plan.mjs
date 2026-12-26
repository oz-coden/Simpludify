import assert from "node:assert/strict";
import { layers, sdkNames } from "./sdk-packages.mjs";

export const stableVersion = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;

function patch(version) {
  const [major, minor, fix] = version.split(".");
  return `${major}.${minor}.${BigInt(fix) + 1n}`;
}

// Changing an exact pin changes the parent's tarball. Visit it once, even
// when multiple children change in the same release.
export function planVersions(current, args) {
  assert(
    args.length,
    "Expected name=X.Y.Z assignments (release for the workspace)",
  );
  const next = { ...current };
  const assigned = new Set();
  for (const arg of args) {
    const [name, version, ...extra] = arg.split("=");
    assert(
      (name === "release" || sdkNames.includes(name)) &&
        !extra.length &&
        !assigned.has(name),
      `Invalid or repeated target: ${arg}`,
    );
    assert.match(version, stableVersion);
    assert(
      version.localeCompare(current[name], "en", { numeric: true }) > 0,
      `Version must increase: ${arg}`,
    );
    next[name] = version;
    assigned.add(name);
  }
  for (const name of sdkNames) {
    if (
      !assigned.has(name) &&
      layers[name].some((dep) => next[dep] !== current[dep])
    )
      next[name] = patch(current[name]);
  }
  return next;
}
