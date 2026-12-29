import assert from "node:assert/strict";
import { layers, sdkNames } from "./sdk-packages.mjs";

import { matchesRequirement } from "./site-assets/resolve-sdk.js";

export const stableVersion = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;

function bump(version, level) {
  const parts = version.split(".");
  const i = ["major", "minor", "patch"].indexOf(level);
  return parts
    .map((n, j) => (j < i ? n : j === i ? String(BigInt(n) + 1n) : "0"))
    .join(".");
}

export function planVersions(current, args) {
  const dependents = args.includes("--dependents");
  const targets = args.filter((a) => a !== "--dependents");
  const level = targets[0];
  const next = { ...current };
  const assigned = new Set();
  if (["patch", "minor", "major"].includes(level)) {
    targets.shift();
    if (targets.length === 1 && targets[0] === "--all")
      targets.splice(0, 1, ...sdkNames);
    for (const name of targets) {
      assert(
        sdkNames.includes(name) && !assigned.has(name),
        `Invalid or repeated target: ${name}`,
      );
      next[name] = bump(current[name], level);
      assigned.add(name);
    }
  } else {
    for (const arg of targets) {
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
  }
  assert(assigned.size, "Select packages or use --all");
  if (dependents)
    for (const name of sdkNames)
      if (
        !assigned.has(name) &&
        layers[name].some((dep) => next[dep] !== current[dep])
      ) {
        // A re-export may expose a dependency break. Avoid publishing it as
        // a patch by default. Explicit, reviewed assignments take precedence.
        const incompatible = layers[name].some(
          (dep) => !matchesRequirement(next[dep], `^${current[dep]}`),
        );
        const breaking = current[name].startsWith("0.") ? "minor" : "major";
        next[name] = bump(current[name], incompatible ? breaking : "patch");
      }
  return next;
}
