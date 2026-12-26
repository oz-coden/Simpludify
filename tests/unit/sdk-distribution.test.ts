import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
// @ts-expect-error Build tools are native ESM.
import { publishedArchive } from "../../scripts/published-archive.mjs";
// @ts-expect-error Build tools are native ESM.
import { copyStarter } from "../../scripts/starter-files.mjs";

it("stages only intentional starter inputs from a previously used template", () => {
  const root = mkdtempSync(join(tmpdir(), "sdk-starter-"));
  try {
    const source = join(root, "template"),
      output = join(root, "game");
    mkdirSync(source);
    copyStarter(source);
    const extras = [
      ".env.local",
      ".npmrc",
      "package-lock.json",
      "scripts/scratch.mjs",
      "public/LICENSE.txt",
    ];
    for (const extra of extras) {
      const file = join(source, extra);
      mkdirSync(join(file, ".."), { recursive: true });
      writeFileSync(file, "local fixture");
    }
    copyStarter(output, source);
    for (const extra of extras)
      expect(existsSync(join(output, extra))).toBe(false);
    for (const file of [
      "main.ts",
      "scripts/licenses.mjs",
      "third-party/colord/LICENSE.md",
    ])
      expect(existsSync(join(output, file))).toBe(true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
it("checks archive identity again if a registry entry appears after preflight", async () => {
  const entry = {
    name: "@simpludify/scene",
    version: "1.2.3",
    integrity: "expected",
  };
  const record = {
    name: entry.name,
    version: entry.version,
    dist: { integrity: entry.integrity },
  };
  const states = [
    new Response(null, { status: 404 }),
    Response.json(record),
    Response.json({ ...record, dist: { integrity: "different" } }),
    new Response(null, { status: 503 }),
  ];
  const lookup = async () => states.shift();
  expect(await publishedArchive(entry, lookup)).toBe(false);
  expect(await publishedArchive(entry, lookup)).toBe(true);
  await expect(publishedArchive(entry, lookup)).rejects.toThrow(
    "archive differs",
  );
  await expect(publishedArchive(entry, lookup)).rejects.toThrow("503");
});
