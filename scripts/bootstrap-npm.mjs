import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import {
  bootstrapVersion,
  checkStages,
  configure,
  needsTrust,
  planRegistration,
  repository,
  workflow,
} from "./npm-bootstrap-plan.mjs";
import { listPublishers } from "./npm-trust-list.mjs";
import { sdkNames } from "./sdk-packages.mjs";

const registry = "https://registry.npmjs.org/";
const args = process.argv.slice(2);
assert(
  args.length === 0 || (args.length === 1 && args[0] === "--apply"),
  "Usage: npm run bootstrap:npm [-- --apply]",
);
assert.equal(sdkNames.length, 20);

async function inspect(name) {
  const response = await fetch(`${registry}@simpludify%2f${name}`, {
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 404) return planRegistration(name, null);
  assert(response.ok, `${name}: npm returned ${response.status}`);
  return planRegistration(name, await response.json());
}

function applyCLI(cwd) {
  const cli = process.env.npm_execpath;
  assert(cli && /npm-cli\.js$/.test(cli), "Run with npm 11.21.3");
  function npm(command, interactive = false) {
    const result = spawnSync(
      process.execPath,
      [cli, ...command, `--registry=${registry}`],
      {
        cwd,
        encoding: "utf8",
        stdio: interactive ? "inherit" : ["inherit", "pipe", "inherit"],
      },
    );
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw new Error(
        `npm ${command.slice(0, 2).join(" ")} failed. Check npm login and permissions, then rerun.`,
      );
    return result.stdout?.trim();
  }
  const trustArgs = (pkg) => [
    "trust",
    "github",
    pkg,
    `--repo=${repository}`,
    `--file=${workflow}`,
    "--allow-publish",
    "--yes",
  ];
  const missing = async (entry) =>
    needsTrust(entry, await listPublishers(cli, cwd, entry.pkg, registry));
  assert.equal(
    npm(["--version"]),
    "11.21.3",
    "Use npx --yes npm@11.21.3 run bootstrap:npm -- --apply",
  );
  assert(
    process.stdin.isTTY && process.stdout.isTTY,
    "Use an interactive terminal without pipes or output redirection for npm 2FA",
  );
  const scope = npm(["config", "get", "@simpludify:registry"]);
  assert(
    scope === "undefined" || scope === registry,
    "Remove the custom @simpludify registry first",
  );
  const preview = JSON.parse(
    npm([...trustArgs("@simpludify/grid"), "--dry-run", "--json"]),
  );
  assert(
    preview.repository === repository &&
      preview.file === workflow &&
      !preview.environment,
  );
  assert.deepEqual(preview.permissions, ["createPackage"]);
  try {
    console.log("npm account:", npm(["whoami"]));
  } catch {
    npm(["login"], true);
    console.log("npm account:", npm(["whoami"]));
  }
  return {
    missing,
    check(entry) {
      checkStages(
        entry,
        JSON.parse(npm(["stage", "list", entry.pkg, "--json"])),
      );
    },
    stage(pkg) {
      // This temporary directory never contains SDK archives, sources or scripts.
      writeFileSync(
        join(cwd, "package.json"),
        JSON.stringify({
          name: pkg,
          version: bootstrapVersion,
          description:
            "Name reservation only. Never approve. Keep pending until the SDK release is verified.",
        }),
      );
      npm(
        [
          "stage",
          "publish",
          ".",
          "--access=public",
          "--tag=bootstrap",
          "--ignore-scripts",
        ],
        true,
      );
    },
    trust(pkg) {
      npm(trustArgs(pkg), true);
    },
  };
}

const entries = await Promise.all(sdkNames.map(inspect));
for (const { pkg, stage, existing } of entries)
  console.log(
    pkg,
    existing
      ? "verify only"
      : stage
        ? "reserve + configure"
        : "check or configure",
  );
if (args.length) {
  const cwd = mkdtempSync(join(tmpdir(), "simpludify-npm-"));
  try {
    await configure(entries, applyCLI(cwd), pause);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
} else {
  console.log(
    "Preview only. Publisher settings require authenticated verification.",
  );
}
