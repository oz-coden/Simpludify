import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { catalog, registryRows, releaseFile } from "./sdk-catalog.mjs";
import { sdkNames } from "./sdk-packages.mjs";

const previous = existsSync(releaseFile)
  ? JSON.parse(readFileSync(releaseFile, "utf8")).releases
  : [];
async function getReleases(name) {
  const response = await fetch(
    `https://registry.npmjs.org/@simpludify%2f${name}`,
    { signal: AbortSignal.timeout(20000) },
  );
  if (response.status === 404) return [];
  if (!response.ok)
    throw new Error(`npm lookup for ${name} returned ${response.status}`);
  return registryRows(name, await response.json());
}
const releases = (await Promise.all(sdkNames.map(getReleases))).flat();
for (const old of previous) {
  const found = releases.find(
    (pkg) => pkg.name === old.name && pkg.version === old.version,
  );
  assert(
    found && old.integrity === found.integrity,
    `Missing or changed npm archive: ${old.name}@${old.version}`,
  );
}
const snapshot = { registryCheckedAt: new Date().toISOString(), releases };
const { records } = catalog(snapshot);
if (process.argv.includes("--expect-published")) {
  for (const record of records.filter((pkg) => pkg.channel === "source")) {
    const published = releases.find(
      (r) => r.name === record.name && r.version === record.version,
    );
    assert(published, `Missing release for ${record.name}@${record.version}`);
    assert.equal(published.node, record.node);
    assert.deepEqual(published.requires, record.requires);
    assert.deepEqual(published.external, record.external);
  }
}
writeFileSync(releaseFile, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `Verified ${releases.length} stable npm manifests for ${sdkNames.length} SDK names`,
);
