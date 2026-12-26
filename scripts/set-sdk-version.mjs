import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { checkSdkDocs, versionedGuides } from "./sdk-docs.mjs";
import { sdkNames } from "./sdk-packages.mjs";

const version = process.argv[2];
assert(
  process.argv.length === 3 && /^\d+\.\d+\.\d+$/.test(version),
  "Usage: npm run version:sdk -- X.Y.Z",
);
const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const json = (path) => JSON.parse(read(path));
const write = (path, value) => writeFileSync(new URL(path, root), value);
const writeJSON = (path, value) =>
  write(path, `${JSON.stringify(value, null, 2)}\n`);
const previous = json("package.json").version;
checkSdkDocs(previous);
const lock = json("package-lock.json");
lock.version = version;
for (const dir of ["", ...sdkNames.map((name) => `packages/${name}`)]) {
  const file = dir ? `${dir}/package.json` : "package.json";
  const manifest = json(file);
  manifest.version = version;
  lock.packages[dir].version = version;
  for (const name of Object.keys(manifest.dependencies ?? {})) {
    if (!name.startsWith("@simpludify/")) continue;
    manifest.dependencies[name] = version;
    lock.packages[dir].dependencies[name] = version;
  }
  writeJSON(file, manifest);
}
const starter = "templates/npm-vite/package.json";
const template = json(starter);
template.dependencies["@simpludify/web"] = version;
writeJSON(starter, template);
writeJSON("package-lock.json", lock);
const source = "packages/foundation/src/version.ts";
write(
  source,
  read(source).replace(
    /ENGINE_VERSION = "[^"]+"/,
    `ENGINE_VERSION = "${version}"`,
  ),
);
for (const name of sdkNames) {
  const path = `packages/${name}/README.md`;
  write(path, read(path).replaceAll(previous, version));
}
for (const path of versionedGuides) {
  // The first version names the checkout. Preserve release history and registry examples.
  write(path, read(path).replace(previous, version));
}
checkSdkDocs(version);
await import("./sdk-version.mjs");
await import("./check-package-readmes.mjs");
console.log(
  `SDK ${previous} → ${version}. Review release notes and registry status before publishing.`,
);
