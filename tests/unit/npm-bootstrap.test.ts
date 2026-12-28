import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
  planRegistration: liveRegistration,
  registrationPlanner,
} = bootstrap;

// A registry refresh must not change the inputs of the first-release scenarios.
const planRegistration = registrationPlanner(
  [
    { name: "grid", version: "0.1.0", channel: "npm" },
    { name: "core", version: "0.4.0", channel: "npm" },
  ],
  { grid: "0.1.0", core: "0.5.0", history: "0.1.0", simulation: "0.1.0" },
);
const history = planRegistration("history", null);
const simulation = planRegistration("simulation", {
  name: "@simpludify/simulation",
  versions: { "0.0.0-stage": {} },
});
const published = JSON.parse(
  readFileSync(
    new URL("../../scripts/sdk-releases.json", import.meta.url),
    "utf8",
  ),
).releases as { name: string; version: string }[];
const core = planRegistration("core", {
  name: "@simpludify/runtime",
  versions: { "0.4.0": {} },
});
it("protects every released name before and after refreshing the catalog", () => {
  for (const name of new Set(published.map((entry) => entry.name)))
    expect(() => liveRegistration(name, null)).toThrow();
  const refreshed = registrationPlanner(
    [{ name: "history", version: "0.1.0", channel: "npm" }],
    { history: "0.1.0" },
  );
  expect(() => refreshed("history", null)).toThrow();
  expect(
    refreshed("history", { name: history.pkg, versions: { "0.1.0": {} } }),
  ).toMatchObject({ existing: true, stage: false });
});
const publisher = {
  type: "github",
  repository: "oz-coden/Simpludify",
  file: "npm-publish.yml",
  permissions: ["createPackage"],
};
it("reserves only new names and never stages an SDK release", () => {
  expect(history.stage).toBe(true);
  expect(simulation.stage).toBe(false);
  expect(bootstrapVersion).toBe("0.0.0-bootstrap.0");

  expect(
    planRegistration("grid", {
      name: "@simpludify/grid",
      versions: { "0.1.0": {} },
    }),
  ).toMatchObject({ existing: true, stage: false });
  expect(() =>
    planRegistration("core", {
      name: "@simpludify/runtime",
      versions: { "0.3.0": {} },
    }),
  ).toThrow();
  expect(() =>
    planRegistration("history", {
      name: history.pkg,
      versions: { "0.1.0": {} },
    }),
  ).toThrow();
  expect(() => planRegistration("other", null)).toThrow();
});
it("accepts only the bootstrap stage for this package", () => {
  const stage = {
    packageName: history.pkg,
    version: bootstrapVersion,
    tag: "bootstrap",
  };
  checkStages(history, [stage]);
  for (const change of [
    { version: history.version },
    { tag: "latest" },
    { packageName: simulation.pkg },
  ])
    expect(() => checkStages(history, [{ ...stage, ...change }])).toThrow();
});
it("protects existing trust settings and detects conflicts", () => {
  expect(needsTrust(history, [])).toBe(true);
  expect(needsTrust(simulation, [])).toBe(true);
  expect(needsTrust(core, [publisher])).toBe(false);
  expect(() => needsTrust(core, [])).toThrow();
  for (const change of [
    { repository: "other/repo" },
    { file: "other.yml" },
    { environment: "prod" },
    { type: "gitlab" },
    { permissions: ["createStagedPackage"] },
  ])
    expect(() => needsTrust(history, [{ ...publisher, ...change }])).toThrow();
  const output = JSON.stringify(publisher);
  expect(() => needsTrust(history, output + output)).toThrow();
  expect(() => needsTrust(history, [publisher, publisher])).toThrow();
});
it("checks all existing settings before writing and resumes after interruption", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const registered = new Set([core.pkg, simulation.pkg]);
  const cli = {
    stage: vi.fn(),
    check: vi.fn(),
    missing: async ({ pkg }: { pkg: string }) => !registered.has(pkg),
    trust: vi.fn((pkg: string) => registered.add(pkg)),
  };
  const run = (first: unknown) =>
    configure([first, simulation, core], cli, async () => {});
  cli.check
    .mockImplementationOnce(() => {})
    .mockImplementationOnce(() => {
      throw new Error("conflict");
    });
  await expect(run(history)).rejects.toThrow("conflict");
  expect(cli.stage).not.toHaveBeenCalled();
  expect(cli.trust).not.toHaveBeenCalled();
  cli.trust.mockImplementationOnce(() => {
    throw new Error("interrupted");
  });
  await expect(run(history)).rejects.toThrow("interrupted");
  await run({ ...history, stage: false });
  await run({ ...history, stage: false });
  const message = log.mock.calls.at(-1)?.[0];
  log.mockRestore();
  expect(message).toContain(
    "Keep 0.0.0-bootstrap.0 stages pending until the SDK release is verified",
  );
  expect(message).toContain("Never approve");
  expect(cli.stage.mock.calls).toEqual([[history.pkg]]);
  expect(cli.trust.mock.calls).toEqual([[history.pkg], [history.pkg]]);
});

it("keeps npm authentication separate from verified publisher results", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "npm trust fixture "));
  const cli = join(cwd, "npm-cli.js");
  const list = () =>
    listPublishers(cli, cwd, history.pkg, "https://registry.invalid/");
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
