import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layers, sdkNames } from "./sdk-packages.mjs";

const languages = ["ja", "en"];
export const versionedGuides = [
  "README.md",
  ...languages.flatMap((language) =>
    [
      "index",
      "architecture",
      "api",
      "host-boundary",
      "limitations",
      "getting-started",
      "roadmap",
      "npm",
      "npm-publishing",
      "specs/packages",
    ].map((page) => `docs/${language}/${page}.md`),
  ),
];
const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

export function checkSdkDocs(version) {
  for (const path of versionedGuides) {
    const firstVersion = read(path).match(/\b\d+\.\d+\.\d+\b/u)?.[0];
    assert.equal(firstVersion, version, `Stale SDK version in ${path}`);
  }
  for (const language of languages) {
    const path = `docs/${language}/specs/packages.md`;
    const rows = [
      ...read(path).matchAll(
        /^\| *`([a-z-]+)` *\|[^|\n]+\| *([^|\n]+?) *\|$/gm,
      ),
    ];
    assert.equal(rows.length, sdkNames.length, `SDK package count in ${path}`);
    const graph = Object.fromEntries(
      rows.map(([, name, deps]) => [
        name,
        deps === "—" ? [] : deps.split(", "),
      ]),
    );
    assert.deepEqual(graph, layers, `Outdated dependency table in ${path}`);
  }
}
