import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dependencyOrder, layers, sdkNames } from "./sdk-packages.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const json = (path) => JSON.parse(read(path));
export const sdkVersion = json("package.json").version;
assert.match(sdkVersion, /^\d+\.\d+\.\d+$/);
assert.deepEqual(dependencyOrder(), sdkNames);
assert.deepEqual(
  readdirSync(new URL("packages", root), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort(),
  [...sdkNames].sort(),
);
const lock = json("package-lock.json");
assert.equal(lock.version, sdkVersion);
assert.equal(lock.packages[""].version, sdkVersion);
for (const name of sdkNames) {
  const path = `packages/${name}`;
  const manifest = json(`${path}/package.json`);
  assert.equal(manifest.name, `@simpludify/${name}`);
  assert.equal(manifest.version, sdkVersion, `${name}: SDK version mismatch`);
  const expected = Object.fromEntries(
    layers[name].map((dep) => [`@simpludify/${dep}`, sdkVersion]),
  );
  if (name === "web")
    expected["pixi.js"] = lock.packages["node_modules/pixi.js"].version;
  assert.deepEqual(
    manifest.dependencies ?? {},
    expected,
    `${name}: incorrect SDK dependencies`,
  );
  assert.equal(lock.packages[path].version, sdkVersion);
  assert.deepEqual(lock.packages[path].dependencies ?? {}, expected);
  assert.equal(lock.packages[`node_modules/${manifest.name}`].resolved, path);
}
assert.equal(
  read("packages/foundation/src/version.ts").match(
    /ENGINE_VERSION = "([^"]+)"/,
  )?.[1],
  sdkVersion,
  "ENGINE_VERSION mismatch",
);
assert.equal(
  json("templates/npm-vite/package.json").dependencies["@simpludify/web"],
  sdkVersion,
);
