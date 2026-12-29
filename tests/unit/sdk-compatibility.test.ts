import { expect, it } from "vitest";
// @ts-expect-error Build tools are native ESM.
import * as sdk from "../../scripts/sdk-catalog.mjs";
// @ts-expect-error Build tools are native ESM.
import { packageVersions } from "../../scripts/sdk-version.mjs";
// @ts-expect-error This is the same pure resolver bundled in Pages.
import { resolveSdk } from "../../scripts/site-assets/resolve-sdk.js";

const { catalog, registryRows, sdkRecord } = sdk;
const record = (
  name: string,
  version: string,
  requires: Record<string, string> = {},
  channel = "npm",
) => ({ name, version, requires, channel });
it("uses the declared edges of each release, including earlier npm pairs", () => {
  const { records } = catalog();
  const web = record("web", "0.3.0");
  const { items } = resolveSdk(records, [web, record("core", "0.3.0")]);
  expect(
    items.map(({ record: r }: { record: { name: string } }) => r.name),
  ).toEqual(["web", "core"]);
  expect(
    resolveSdk(records, [web, record("core", "0.2.1")]).error,
  ).toMatchObject({ kind: "conflict", previous: { parent: { name: "web" } } });
  expect(resolveSdk(records, [record("core", "7.0.0")]).error.kind).toBe(
    "missing",
  );
});
it("permits independent exact versions and detects conflicting transitive pins", () => {
  const left = record("graphics", "2.3.1", { scene: "1.0.0" });
  const right = record("input", "2.3.1", { scene: "1.2.0" });
  const scene = record("scene", "1.0.0");
  const other = record("scene", "1.2.0");
  const records = [left, right, scene, other];
  expect(resolveSdk(records, [left, scene]).items).toHaveLength(2);
  expect(resolveSdk(records, [left, right]).error).toMatchObject({
    kind: "conflict",
    source: { parent: right },
    previous: { parent: left },
  });
  expect(resolveSdk(records, [scene, other]).error.kind).toBe("conflict");
});
it("keeps source and registry identities separate and detects incomplete graphs", () => {
  const a = record("a", "1.0.0", { b: "2.0.0" });
  const b = record("b", "2.0.0", { a: "1.0.0" });
  const src = record("a", "1.0.0", {}, "source");
  expect(resolveSdk([a, b, src], [a, src]).error.kind).toBe("mixed");
  expect(resolveSdk([a], [a]).error.kind).toBe("missing");
  expect(resolveSdk([a, b], [a]).error.kind).toBe("cycle");
});
it("rejects unmodelled range and peer contracts instead of guessing", () => {
  const pkg = { name: "@simpludify/web", version: "0.5.0" };
  expect(() =>
    sdkRecord(
      { ...pkg, dependencies: { "@simpludify/core": "~0.3.0" } },
      "npm",
    ),
  ).toThrow("exact");
  expect(() =>
    sdkRecord({ ...pkg, peerDependencies: { "@simpludify/core": "*" } }, "npm"),
  ).toThrow("peerDependencies");
});
it("excludes staging builds and orders releases numerically", () => {
  const name = "@simpludify/core";
  const versions = Object.fromEntries(
    ["0.1.2", "0.1.10", "0.2.0-rc.1"].map((version) => [
      version,
      { version, name, dist: { integrity: "sha512-test" } },
    ]),
  );
  expect(
    registryRows("core", { name, versions }).map(
      (r: { version: string }) => r.version,
    ),
  ).toEqual(["0.1.10", "0.1.2"]);
});

it("resolves the split npm release without pulling extra packages into standalone installs", () => {
  const { records } = catalog();
  const web = record("web", "0.4.0");
  const grid = record("grid", "0.1.0");
  const random = record("random", "0.1.0");
  for (const pkg of [grid, random]) {
    expect(resolveSdk(records, [pkg]).items).toHaveLength(1);
  }
  const { items } = resolveSdk(records, [web, grid, random]);
  expect(items).toHaveLength(20);
  for (const { record: pkg } of items) {
    expect(pkg.channel).toBe("npm");
    expect(pkg.version).toBe(
      ["core", "web"].includes(pkg.name) ? "0.4.0" : "0.1.0",
    );
  }
  expect(resolveSdk(records, [web, record("core", "0.3.0")]).error.kind).toBe(
    "conflict",
  );
});

it("resolves all 27 development packages while keeping the seven additions independent", () => {
  const { records } = catalog();
  const source = (name: string) =>
    record(name, packageVersions[name], {}, "source");
  for (const name of [
    "pathfinding",
    "simulation",
    "history",
    "validation",
    "persistence",
    "network",
    "session",
  ]) {
    expect(resolveSdk(records, [source(name)]).items).toHaveLength(1);
  }
  const { items } = resolveSdk(records, [source("web")]);
  expect(items).toHaveLength(27);
  for (const { record: pkg } of items) expect(pkg.channel).toBe("source");
});

it("resolves Web 0.5.0 from npm and rejects a direct pin to the previous Core", () => {
  const { records } = catalog();
  const web = record("web", "0.5.0");
  const { items } = resolveSdk(records, [web]);
  expect(items).toHaveLength(27);
  for (const { record: pkg } of items) {
    expect(pkg.channel).toBe("npm");
    expect(pkg.version).toBe(
      ["core", "web"].includes(pkg.name) ? "0.5.0" : "0.1.0",
    );
  }
  expect(
    resolveSdk(records, [web, record("core", "0.4.0")]).error,
  ).toMatchObject({
    kind: "conflict",
    previous: { parent: { name: "web", version: "0.5.0" } },
  });
});

it("resolves the mixed 0.5.1 release and flags older service pins", () => {
  const { records } = catalog();
  const web = record("web", "0.5.1");
  const patched = new Set(["network", "session", "simulation"]);
  const { items } = resolveSdk(records, [web]);
  expect(items).toHaveLength(27);
  for (const { record: pkg } of items) {
    expect(pkg.channel).toBe("npm");
    const expected = ["web", "core"].includes(pkg.name)
      ? "0.5.1"
      : patched.has(pkg.name)
        ? "0.1.1"
        : "0.1.0";
    expect(pkg.version).toBe(expected);
  }
  for (const name of patched)
    expect(resolveSdk(records, [web, record(name, "0.1.0")]).error.kind).toBe(
      "conflict",
    );
  expect(resolveSdk(records, [web, record("core", "0.5.0")]).error.kind).toBe(
    "conflict",
  );
});

it("pins Network 0.1.2 through Web 0.5.2 and keeps the other services compatible", () => {
  const { records } = catalog();
  const web = record("web", "0.5.2");
  const { items } = resolveSdk(records, [
    web,
    record("simulation", "0.1.1"),
    record("session", "0.1.1"),
  ]);
  expect(items).toHaveLength(27);
  const pins = Object.fromEntries(
    items.map(
      ({ record: pkg }: { record: { name: string; version: string } }) => [
        pkg.name,
        pkg.version,
      ],
    ),
  );
  expect(pins).toMatchObject({
    web: "0.5.2",
    core: "0.5.2",
    network: "0.1.2",
    session: "0.1.1",
    simulation: "0.1.1",
  });
  for (const old of [record("core", "0.5.1"), record("network", "0.1.1")]) {
    expect(resolveSdk(records, [web, old]).error.kind).toBe("conflict");
  }
});
it("selects compatible patches and respects explicit pins", () => {
  const a = record("a", "1.0.0", { b: "^0.2.1" });
  const b = record("b", "0.2.1");
  const records = [a, b, record("b", "0.2.2"), record("b", "0.3.0")];
  expect(resolveSdk(records, [a]).items[1].record.version).toBe("0.2.2");
  expect(resolveSdk(records, [a, b]).items[1].record.version).toBe("0.2.1");
  expect(resolveSdk(records, [a, records[3]]).error.kind).toBe("conflict");
});

it("skips unrelated alternatives on a conflicting pin", () => {
  let reads = 0;
  const requires: Record<string, string> = {};
  const web = record("web", "1.0.0", requires);
  const grid = record("grid", "0.1.0");
  const records = [web, grid, record("grid", "0.2.0")];
  for (let i = 0; i < 7; i++) {
    const name = `optional-${i}`;
    requires[name] = "^0.1.0";
    for (let j = 0; j < 3; j++) {
      records.push({
        ...record(name, `0.1.${j}`),
        get requires() {
          reads++;
          return {};
        },
      });
    }
  }
  requires.grid = "^0.2.0";
  expect(resolveSdk(records, [web, grid]).error.kind).toBe("conflict");
  expect(reads).toBe(7);
});
it("retries a parent when its newest child has incompatible transitive requirements", () => {
  const root = record("r", "1.0.0", { a: "^1.0.0", b: "^1.0.0" });
  const pin = record("c", "1.0.0");
  const records = [
    root,
    pin,
    record("c", "2.0.0"),
    record("a", "1.1.0", { c: "2.0.0" }),
    record("a", "1.0.0", { c: "1.0.0" }),
    record("b", "1.0.0", { c: "1.0.0" }),
  ];
  expect(resolveSdk(records, [root]).items[1].record.version).toBe("1.0.0");
});
