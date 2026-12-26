import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { packageVersions } from "./sdk-version.mjs";

export const repository = "oz-coden/Simpludify";
export const workflow = "npm-publish.yml";
export const bootstrapVersion = "0.0.0-bootstrap.0";

// A missing registry record alone must never authorize a reservation.
const reservations = new Set([
  "history",
  "network",
  "pathfinding",
  "persistence",
  "session",
  "simulation",
  "validation",
]);
const catalog = JSON.parse(
  readFileSync(new URL("./sdk-releases.json", import.meta.url), "utf8"),
).releases;
export const planRegistration = registrationPlanner(catalog, packageVersions);
export function registrationPlanner(releases, versions) {
  return (name, metadata) => {
    assert(Object.hasOwn(versions, name), "Unknown SDK name");
    const known = releases
      .filter((entry) => entry.name === name && entry.channel === "npm")
      .map((entry) => entry.version);
    const existing = known.length > 0;
    const version = versions[name];
    if (!existing) {
      assert(
        reservations.has(name),
        "Review the bootstrap scope for this package",
      );
      assert.equal(version, "0.1.0");
    }
    const pkg = `@simpludify/${name}`;
    if (metadata === null) {
      assert(!existing, `Missing existing package ${pkg}`);
      return { pkg, version, stage: true, existing };
    }
    assert.equal(metadata.name, pkg);
    if (existing) {
      assert(
        known.every((v) => Object.hasOwn(metadata.versions, v)) &&
          (known.includes(version) ||
            !Object.hasOwn(metadata.versions, version)),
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
  };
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
