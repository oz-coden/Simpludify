import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runPublication } from "./publish-queue.mjs";
import { layers, sdkNames } from "./sdk-packages.mjs";
import { packageVersions, sdkVersion } from "./sdk-version.mjs";

const root = resolve(import.meta.dirname, "..");
process.chdir(root);
const npmCLI = process.env.npm_execpath;
const publish = process.argv.includes("--publish");
if (process.argv.some((value, index) => index > 1 && value !== "--publish"))
  throw new Error("Usage: node scripts/publish-packages.mjs [--publish]");
if (process.env.RELEASE_TAG !== undefined)
  assert.equal(
    process.env.RELEASE_TAG,
    `v${sdkVersion}`,
    "Approved tag must match SDK version",
  );
if (publish) {
  assert.equal(
    process.env.RELEASE_TAG,
    `v${sdkVersion}`,
    "Approved tag must match SDK version",
  );
  assert.equal(
    execFileSync(
      "git",
      ["rev-parse", `refs/tags/${process.env.RELEASE_TAG}^{commit}`],
      { encoding: "utf8" },
    ).trim(),
    process.env.GITHUB_SHA,
    "Tag must identify the dispatched source commit",
  );
  assert.equal(
    process.env.GITHUB_ACTIONS,
    "true",
    "Publishing requires GitHub Actions OIDC",
  );
  assert(
    process.env.ACTIONS_ID_TOKEN_REQUEST_URL &&
      process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,
    "Missing OIDC capability",
  );
  assert(
    !process.env.NODE_AUTH_TOKEN && !process.env.NPM_TOKEN,
    "Token credentials are not accepted by this workflow",
  );
}
const output = resolve("test-results/packages");
mkdirSync(output, { recursive: true });
const record = {
  commit: process.env.GITHUB_SHA,
  tag: process.env.RELEASE_TAG,
  publish,
  packages: [],
};

function publishArchive(item) {
  console.log(`Starting npm publish for ${item.name}@${item.version}`);
  return new Promise((resolve, reject) => {
    const child = spawn(
      npmCLI ? process.execPath : "npm",
      [
        ...(npmCLI ? [npmCLI] : []),
        "publish",
        item.path,
        "--access",
        "public",
        "--tag",
        "latest",
        "--ignore-scripts",
        "--registry",
        "https://registry.npmjs.org/",
      ],
      { stdio: "inherit" },
    );
    child.once("error", reject);
    child.once("close", (code, signal) => {
      if (code === 0) resolve();
      else
        reject(
          new Error(`npm publish failed for ${item.name} (${signal ?? code})`),
        );
    });
  });
}

try {
  record.packages = sdkNames.map((name) => {
    const packed = JSON.parse(
      readFileSync(`${output}/${name}-pack.json`, "utf8"),
    )[0];
    const manifest = JSON.parse(
      readFileSync(`packages/${name}/package.json`, "utf8"),
    );
    assert.equal(manifest.name, `@simpludify/${name}`);
    assert.equal(manifest.version, packageVersions[name]);
    assert.equal(manifest.private, undefined);
    assert.equal(
      manifest.repository.url,
      "git+https://github.com/oz-coden/Simpludify.git",
    );
    assert.equal(packed.name, manifest.name);
    assert.equal(packed.version, manifest.version);
    assert.equal(packed.filename, `simpludify-${name}-${manifest.version}.tgz`);
    const path = resolve(output, packed.filename);
    const archived = JSON.parse(
      execFileSync("tar", ["-xOf", path, "package/package.json"], {
        encoding: "utf8",
      }),
    );
    assert.deepEqual(
      archived,
      manifest,
      "Archive metadata must match the validated source manifest",
    );
    assert.equal(
      `sha512-${createHash("sha512").update(readFileSync(path)).digest("base64")}`,
      packed.integrity,
    );
    return {
      name: manifest.name,
      version: manifest.version,
      integrity: packed.integrity,
      path,
      dependencies: layers[name].map((dep) => `@simpludify/${dep}`),
      status: "pending",
    };
  });
  await runPublication(record.packages, {
    publish: publish ? publishArchive : undefined,
  });
  record.ok = true;
} catch (error) {
  record.ok = false;
  record.error = String(error);
  throw error;
} finally {
  for (const item of record.packages)
    console.log(`${item.name}@${item.version}: ${item.status}`);
  const text = `${JSON.stringify(record, null, 2)}\n`;
  writeFileSync(`${output}/publication.json`, text);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `\n### npm publication\n\n\`\`\`json\n${text}\`\`\`\n`,
    );
  }
}
