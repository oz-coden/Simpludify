import { readFileSync, writeFileSync } from "node:fs";
import { checkSdkDocs, versionedGuides } from "./sdk-docs.mjs";
import { layers, sdkNames } from "./sdk-packages.mjs";
import { packageVersions, sdkVersion } from "./sdk-version.mjs";
import { matchesRequirement } from "./site-assets/resolve-sdk.js";
import { planVersions } from "./version-plan.mjs";
import "./check-package-readmes.mjs";

const args = process.argv.slice(2);
const current = { release: sdkVersion, ...packageVersions };
const next = planVersions(
  current,
  args.filter((a) => a !== "--dry-run"),
);
const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const json = (path) => JSON.parse(read(path));
const pending = new Map();
const writeJSON = (path, value) =>
  pending.set(path, `${JSON.stringify(value, null, 2)}\n`);
checkSdkDocs(sdkVersion);
const lock = json("package-lock.json");
if (next.release !== sdkVersion) {
  const manifest = json("package.json");
  manifest.version = lock.version = lock.packages[""].version = next.release;
  writeJSON("package.json", manifest);
  for (const path of versionedGuides)
    pending.set(path, read(path).replace(sdkVersion, next.release));
}
for (const name of sdkNames) {
  const dir = `packages/${name}`;
  const file = `${dir}/package.json`;
  const pkg = json(file);
  pkg.version = lock.packages[dir].version = next[name];
  for (const dep of layers[name]) {
    const key = `@simpludify/${dep}`;
    if (matchesRequirement(next[dep], pkg.dependencies[key])) continue;
    if (current[name] === next[name])
      throw Error(
        `${name} requires ${key} ${pkg.dependencies[key]}. Review the migration and select ${name} or use --dependents.`,
      );
    pkg.dependencies[key] = lock.packages[dir].dependencies[key] =
      `^${next[dep]}`;
  }
  if (current[name] === next[name]) continue;
  writeJSON(file, pkg);
  const guide = `${dir}/README.md`;
  pending.set(
    guide,
    read(guide)
      .replaceAll(
        `Experimental v${current[name]}`,
        `Experimental v${next[name]}`,
      )
      .replaceAll(`${pkg.name}@${current[name]}`, `${pkg.name}@${next[name]}`),
  );
}
if (next.web !== current.web) {
  const starter = "templates/npm-vite/package.json";
  const template = json(starter);
  template.dependencies["@simpludify/web"] = next.web;
  writeJSON(starter, template);
}
if (next.core !== current.core) {
  const version = "packages/core/src/version.ts";
  pending.set(version, read(version).replace(current.core, next.core));
}
writeJSON("package-lock.json", lock);
for (const name of Object.keys(next))
  if (current[name] !== next[name])
    console.log(`${name} ${current[name]} → ${next[name]}`);
if (!args.includes("--dry-run")) {
  for (const [path, value] of pending)
    writeFileSync(new URL(path, root), value);
  checkSdkDocs(next.release);
  await import("./sdk-version.mjs?updated");
  await import("./check-package-readmes.mjs?updated");
}
