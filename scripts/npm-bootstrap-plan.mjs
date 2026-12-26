import assert from "node:assert/strict";
import { packageVersions, sdkVersion } from "./sdk-version.mjs";

export const repository = "oz-coden/Simpludify";
export const workflow = "npm-publish.yml";
export const bootstrapVersion = "0.0.0-bootstrap.0";

export function planRegistration(name, metadata) {
  const existing = name === "core" || name === "web";
  assert.equal(
    sdkVersion,
    "0.4.0",
    "Review the bootstrap scope for this release",
  );
  const version = packageVersions[name];
  assert.equal(version, existing ? "0.4.0" : "0.1.0");
  const pkg = `@simpludify/${name}`;
  if (metadata === null) {
    assert(!existing, `Missing existing package ${pkg}`);
    return { pkg, version, stage: true, existing };
  }
  assert.equal(metadata.name, pkg);
  if (existing) {
    assert(
      metadata.versions["0.3.0"] && !metadata.versions[version],
      `Check releases for ${pkg}`,
    );
  } else {
    assert.deepEqual(
      Object.keys(metadata.versions),
      ["0.0.0-stage"],
      `Check releases for ${pkg}`,
    );
  }
  return { pkg, version, stage: false, existing };
}

export function needsTrust({ pkg, existing }, entries) {
  assert(Array.isArray(entries));
  if (!entries.length && !existing) return true;
  const [trust] = entries;
  assert(
    entries.length === 1 &&
      trust?.type === "github" &&
      trust.repository === repository &&
      trust.file === workflow &&
      !trust.environment &&
      trust.permissions?.includes("createPackage") &&
      Array.isArray(trust.permissions),
    `Review Trusted Publishing for ${pkg} on npmjs.com. No existing settings were changed.`,
  );
  return false;
}

export function checkStages({ pkg, version }, stages) {
  assert(Array.isArray(stages));
  for (const item of stages) {
    assert(
      item.packageName === pkg &&
        item.version === bootstrapVersion &&
        item.tag === "bootstrap",
      `Review pending stages for ${pkg} before publishing ${version}`,
    );
  }
}

export async function configure(entries, cli, pause) {
  for (const entry of entries.filter((e) => !e.stage)) {
    console.log("Checking", entry.pkg);
    cli.check(entry);
    await cli.missing(entry);
  }
  for (const entry of entries.filter((e) => e.stage)) {
    console.log("Reserving", entry.pkg);
    cli.stage(entry.pkg);
    await pause(2000);
  }
  for (const entry of entries.filter((e) => !e.existing)) {
    if (!(await cli.missing(entry))) continue;
    console.log("Adding GitHub publisher for", entry.pkg);
    cli.trust(entry.pkg);
    await pause(2000);
    assert(
      !(await cli.missing(entry)),
      `Publisher not yet visible for ${entry.pkg}. Rerun to verify.`,
    );
  }
  console.log(
    `Verified ${entries.length} publishers. Keep ${bootstrapVersion} stages pending until the SDK release is verified. Never approve them. No SDK release published.`,
  );
}
