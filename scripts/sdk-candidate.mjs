import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { dependencyOrder, sdkNames } from "./sdk-packages.mjs";
import { packageVersions } from "./sdk-version.mjs";

export const candidateDirectory = resolve(
  import.meta.dirname,
  "../test-results/packages",
);
export { sdkNames };
export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

export function readCandidate(targets = sdkNames) {
  return Object.fromEntries(
    targets.map((name) => {
      const [packed] = readJson(join(candidateDirectory, `${name}-pack.json`));
      assert.equal(packed.name, `@simpludify/${name}`);
      assert.equal(packed.version, packageVersions[name]);
      assert.equal(
        packed.filename,
        `simpludify-${name}-${packageVersions[name]}.tgz`,
      );
      const path = join(candidateDirectory, packed.filename);
      const data = readFileSync(path);
      const integrity = createHash("sha512").update(data).digest("base64");
      assert.equal(packed.integrity, `sha512-${integrity}`);
      return [name, { packed, path, data }];
    }),
  );
}

export function runConsumerNpm(project, args, env = {}) {
  assert(process.env.npm_execpath, "Run consumer validation through npm");
  return new Promise((done, reject) => {
    const child = spawn(process.execPath, [process.env.npm_execpath, ...args], {
      cwd: project,
      env: { ...process.env, NODE_PATH: "", ...env },
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? done() : reject(new Error(`npm ${args.join(" ")}: ${code}`)),
    );
  });
}

export const installFlags = ["--no-audit", "--no-fund", "--prefer-offline"];
export const publicRegistry = "https://registry.npmjs.org/";
export const blockedSdkRegistry = "http://127.0.0.1:1/";
export const sdkLocation = (name) => `node_modules/@simpludify/${name}`;

export function writeSdkRegistry(project, url) {
  writeFileSync(join(project, ".npmrc"), `@simpludify:registry=${url}\n`);
}

export function assertInstalledSdk(project, { resolved, integrity }) {
  const lock = readJson(join(project, "package-lock.json"));
  assert.deepEqual(
    Object.keys(lock.packages)
      .filter((path) =>
        /(?:^|\/)node_modules\/@simpludify\/[a-z-]+$/.test(path),
      )
      .sort(),
    sdkNames.map(sdkLocation).sort(),
    "Lockfile must contain one physical entry per SDK package",
  );
  for (const name of sdkNames) {
    const version = packageVersions[name];
    const path = join(project, sdkLocation(name));
    const entry = lock.packages[sdkLocation(name)];
    assert.equal(entry?.version, version, `${name}: locked SDK version`);
    assert.equal(entry.resolved, resolved(name), `${name}: locked SDK origin`);
    if (integrity) assert.equal(entry.integrity, integrity(name));
    assert(!entry.link && !lstatSync(path).isSymbolicLink());
    const relativePath = relative(realpathSync(project), realpathSync(path));
    assert(
      relativePath &&
        !relativePath.startsWith("..") &&
        !isAbsolute(relativePath),
    );
    const manifest = readJson(join(path, "package.json"));
    assert.equal(manifest.name, `@simpludify/${name}`);
    assert.equal(manifest.version, version);
    const source = readJson(
      resolve(import.meta.dirname, "../packages", name, "package.json"),
    );
    assert.deepEqual(
      manifest.dependencies ?? {},
      source.dependencies ?? {},
      `${name}: installed dependency pins`,
    );
  }
}

export const publicSdkUrl = (name, version = packageVersions[name]) =>
  `${publicRegistry}@simpludify/${name}/-/${name}-${version}.tgz`;

export function stageCandidate(project, requested) {
  const targets = dependencyOrder(requested);
  const candidate = readCandidate(targets);
  mkdirSync(join(project, ".sdk"));
  for (const { path, packed } of Object.values(candidate))
    copyFileSync(path, join(project, ".sdk", packed.filename));

  const file = join(project, "package.json");
  const manifest = readJson(file);
  // Exact local files keep a generated project portable across workspaces.
  manifest.overrides ??= {};
  for (const name of targets) {
    const specifier = `@simpludify/${name}`;
    manifest.dependencies[specifier] =
      `file:.sdk/${candidate[name].packed.filename}`;
    // npm also resolves nested exact-version edges while building the ideal tree.
    manifest.overrides[specifier] = `$${specifier}`;
  }
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  return candidate;
}

export async function installCandidateProject(project) {
  const candidate = stageCandidate(project);
  writeSdkRegistry(project, blockedSdkRegistry);
  const resolved = (name) => `file:.sdk/${candidate[name].packed.filename}`;
  await runConsumerNpm(project, [
    "install",
    "--package-lock-only",
    "--ignore-scripts",
    ...installFlags,
  ]);
  await runConsumerNpm(project, ["ci", ...installFlags]);
  assertInstalledSdk(project, {
    resolved,
    integrity: (name) => candidate[name].packed.integrity,
  });
}
