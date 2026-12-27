import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pages } from "./site-config.mjs";

// Mark complete, independently compilable examples with a `ts verify` fence.
// Partial snippets remain explicitly contextual examples, not false standalone fixtures.
export function checkSnippets({ base, playground }) {
  const folder = resolve(".site-build/snippets");
  mkdirSync(folder, { recursive: true });
  const files = [],
    origins = new Map();
  for (const source of new Set([
    "README.md",
    ...pages.map((page) => page.source),
  ])) {
    const text = readFileSync(source, "utf8");
    for (const match of text.matchAll(/```ts verify\n([\s\S]*?)\n```/g)) {
      const file = `${folder}/example-${files.length}.ts`;
      writeFileSync(file, match[1]);
      origins.set(
        file,
        `${source}:${text.slice(0, match.index).split("\n").length}`,
      );
      files.push(file);
    }
  }
  assert(
    files.length >= 5,
    "Standalone documentation fixtures must not disappear silently",
  );
  const standalone = files.length;
  const { examples } = JSON.parse(
    readFileSync(`site-dist/${playground}/examples.json`, "utf8"),
  );
  const links = [];
  for (const { route, lang } of pages) {
    const html = readFileSync(`site-dist/${route}`, "utf8");
    const buttons = [...html.matchAll(/data-play-example href="([^"]+)"/g)];
    assert.equal(
      buttons.length,
      html.match(/data-lang="typescript"/g)?.length ?? 0,
      route,
    );
    for (const match of buttons) links.push([route, lang, match[1]]);
  }
  assert.equal(links.length, examples.length);
  assert(examples.length >= 166, "Unexpected drop in Playground coverage");
  assert.equal(new Set(examples.map((e) => e.id)).size, examples.length);
  for (const [i, { id, route, lang, code, anchor }] of examples.entries()) {
    assert.deepEqual(links[i], [
      route,
      lang,
      `${base}${lang === "en" ? "en/" : ""}playground.html?example=${encodeURIComponent(id)}`,
    ]);
    assert(
      readFileSync(`site-dist/${route}`, "utf8").includes(`id="${anchor}"`),
    );
    const file = `${folder}/play-${i}.ts`;
    writeFileSync(file, code);
    origins.set(file, id);
    files.push(file);
  }
  const config = `${folder}/tsconfig.json`;
  writeFileSync(
    config,
    JSON.stringify(
      {
        extends: resolve("tsconfig.json"),
        compilerOptions: { noUnusedLocals: false, noUnusedParameters: false },
        files: [resolve("env.d.ts"), ...files],
        include: [],
      },
      null,
      2,
    ),
  );
  try {
    execFileSync(
      process.execPath,
      ["node_modules/typescript/bin/tsc", "-p", config],
      { stdio: "inherit" },
    );
  } catch {
    console.error("Source examples:", Object.fromEntries(origins));
    throw new Error("Documentation code examples do not typecheck");
  }
  console.log(
    `Standalone documentation examples typechecked: ${standalone}, Playground entries: ${examples.length}`,
  );
}
