import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
// @ts-expect-error Build tools are native ESM.
import * as bootstrap from "../../scripts/npm-bootstrap-plan.mjs";

// @ts-expect-error Build tools are native ESM.
import { listPublishers } from "../../scripts/npm-trust-list.mjs";

const {
  bootstrapVersion,
  checkStages,
  configure,
  needsTrust,
  planRegistration,
} = bootstrap;

const grid = planRegistration("grid", null);
const random = planRegistration("random", {
  name: "@simpludify/random",
  versions: { "0.0.0-stage": {} },
});
const core = planRegistration("core", {
  name: "@simpludify/core",
  versions: { "0.3.0": {} },
});
const publisher = {
  type: "github",
  repository: "oz-coden/Simpludify",
  file: "npm-publish.yml",
  permissions: ["createPackage"],
};
it("reserves only new names and never stages an SDK release", () => {
  expect(grid.stage).toBe(true);
  expect(random.stage).toBe(false);
  expect(bootstrapVersion).toBe("0.0.0-bootstrap.0");
  expect(() => planRegistration("core", null)).toThrow();
  expect(() =>
    planRegistration("grid", { name: grid.pkg, versions: { "0.1.0": {} } }),
  ).toThrow();
  expect(() => planRegistration("other", null)).toThrow();
});
it("accepts only the bootstrap stage for this package", () => {
  const stage = {
    packageName: grid.pkg,
    version: bootstrapVersion,
    tag: "bootstrap",
  };
  checkStages(grid, [stage]);
  for (const change of [
    { version: grid.version },
    { tag: "latest" },
    { packageName: random.pkg },
  ])
    expect(() => checkStages(grid, [{ ...stage, ...change }])).toThrow();
});
it("protects existing trust settings and detects conflicts", () => {
  expect(needsTrust(grid, [])).toBe(true);
  expect(needsTrust(random, [])).toBe(true);
  expect(needsTrust(core, [publisher])).toBe(false);
  expect(() => needsTrust(core, [])).toThrow();
  for (const change of [
    { repository: "other/repo" },
    { file: "other.yml" },
    { environment: "prod" },
    { type: "gitlab" },
    { permissions: ["createStagedPackage"] },
  ])
    expect(() => needsTrust(grid, [{ ...publisher, ...change }])).toThrow();
  const output = JSON.stringify(publisher);
  expect(() => needsTrust(grid, output + output)).toThrow();
  expect(() => needsTrust(grid, [publisher, publisher])).toThrow();
});
it("checks all existing settings before writing and resumes after interruption", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const registered = new Set([core.pkg, random.pkg]);
  const cli = {
    stage: vi.fn(),
    check: vi.fn(),
    missing: async ({ pkg }: { pkg: string }) => !registered.has(pkg),
    trust: vi.fn((pkg: string) => registered.add(pkg)),
  };
  const run = (first: unknown) =>
    configure([first, random, core], cli, async () => {});
  cli.check
    .mockImplementationOnce(() => {})
    .mockImplementationOnce(() => {
      throw new Error("conflict");
    });
  await expect(run(grid)).rejects.toThrow("conflict");
  expect(cli.stage).not.toHaveBeenCalled();
  expect(cli.trust).not.toHaveBeenCalled();
  cli.trust.mockImplementationOnce(() => {
    throw new Error("interrupted");
  });
  await expect(run(grid)).rejects.toThrow("interrupted");
  await run({ ...grid, stage: false });
  await run({ ...grid, stage: false });
  const message = log.mock.calls.at(-1)?.[0];
  log.mockRestore();
  expect(message).toContain(
    "Keep 0.0.0-bootstrap.0 stages pending until the SDK release is verified",
  );
  expect(message).toContain("Never approve");
  expect(cli.stage.mock.calls).toEqual([[grid.pkg]]);
  expect(cli.trust.mock.calls).toEqual([[grid.pkg], [grid.pkg]]);
});

it("keeps npm authentication separate from verified publisher results", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm trust fixture "));
  const cli = join(cwd, "npm-cli.js");
  const list = () =>
    listPublishers(cli, cwd, grid.pkg, "https://registry.invalid/");
  try {
    const prompt =
      'process.emit("output", "buffer", {title:"Authenticate",url:"private"});';
    const flush = 'process.emit("output", "flush", {json:true});';
    const config = JSON.stringify({ ...publisher, id: "unneeded" });
    writeFileSync(
      cli,
      `${prompt}
      process.emit("output", "standard");
      process.emit("output", "standard", ${JSON.stringify(config)});
      ${flush}`,
    );
    expect(await list()).toEqual([publisher]);
    writeFileSync(cli, prompt + flush);
    expect(await list()).toEqual([]);
    writeFileSync(cli, prompt);
    await expect(list()).rejects.toThrow("Cannot verify");
    writeFileSync(cli, `${flush}process.exitCode=1;`);
    await expect(list()).rejects.toThrow("Cannot verify");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
