import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sdkNames } from "./sdk-packages.mjs";
import { resolveSdk } from "./site-assets/resolve-sdk.js";

const exact = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const scope = "@simpludify/";
export const releaseFile = new URL("./sdk-releases.json", import.meta.url);
const read = (path) => JSON.parse(readFileSync(path, "utf8"));

export function sdkRecord(pkg, channel) {
  const requires = {},
    external = {};
  assert(
    pkg.name.startsWith(scope) &&
      sdkNames.includes(pkg.name.slice(scope.length)),
  );
  assert(exact.test(pkg.version), pkg.version);
  for (const group of ["peerDependencies", "optionalDependencies"]) {
    assert(
      !Object.keys(pkg[group] ?? {}).length,
      `Unsupported ${group} in ${pkg.name}`,
    );
  }
  for (const [key, pin] of Object.entries(pkg.dependencies ?? {})) {
    if (!key.startsWith(scope)) {
      external[key] = pin;
      continue;
    }
    assert(
      typeof pin === "string" && exact.test(pin.replace(/^\^/, "")),
      `Expected exact or caret dependency ${key} in ${pkg.name}@${pkg.version}, got ${pin}`,
    );
    requires[key.slice(scope.length)] = pin;
  }
  return {
    name: pkg.name.slice(scope.length),
    version: pkg.version,
    channel,
    requires,
    external,
    node: pkg.engines?.node ?? null,
  };
}

export function registryRows(name, metadata) {
  assert.equal(metadata.name, scope + name);
  return Object.entries(metadata.versions)
    .filter(([v]) => exact.test(v))
    .map(([version, pkg]) => {
      assert.equal(pkg.name, metadata.name);
      assert.equal(pkg.version, version);
      assert.match(pkg.dist.integrity, /^sha512-/);
      return {
        ...sdkRecord(pkg, "npm"),
        integrity: pkg.dist.integrity,
        ...(pkg.deprecated ? { deprecated: true } : {}),
      };
    })
    .sort((a, b) =>
      b.version.localeCompare(a.version, "en", { numeric: true }),
    );
}

export function catalog(snapshot = read(releaseFile)) {
  const source = sdkNames.map((name) =>
    sdkRecord(
      read(new URL(`../packages/${name}/package.json`, import.meta.url)),
      "source",
    ),
  );
  const records = [...snapshot.releases, ...source];
  assert(
    snapshot.releases.some((pkg) => pkg.name === "web"),
    "Missing npm history",
  );
  assert(snapshot.releases.every((pkg) => pkg.channel === "npm"));
  assert.equal(
    new Set(records.map((r) => [r.channel, r.name, r.version].join(":"))).size,
    records.length,
  );
  for (const record of records) {
    assert(exact.test(record.version) && sdkNames.includes(record.name));
    const { error } = resolveSdk(records, [record]);
    assert(
      !error,
      `Invalid dependency closure for ${record.name}@${record.version}: ${JSON.stringify(error)}`,
    );
  }
  return { schema: 1, registryCheckedAt: snapshot.registryCheckedAt, records };
}
