import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";
import { preparePlayground } from "../index.mjs";

function build(t, base) {
  const stage = mkdtempSync(join(tmpdir(), "playground-"));
  t.after(() => rmSync(stage, { recursive: true, force: true }));
  const output = join(stage, "dist");
  mkdirSync(join(stage, "runtime"));
  for (const path of ["sdk.js", "sdk.css"])
    writeFileSync(join(stage, "runtime", path), "");
  const examples = [{ id: "first", code: "console.log(1);" }];
  const result = preparePlayground({
    stage,
    output,
    base,
    version: "1.0.0",
    theme: "",
    examples,
    assets: { "hero.svg": "data:," },
    declarations: {
      "/sdk/web/src/index.d.ts":
        "export declare class Game { run(): Promise<void>; }",
    },
  });
  return { stage, ...result, runtime: join(output, result.dir) };
}
test("both routes share one versioned payload at either site base", (t) => {
  for (const base of ["/", "/Simpludify/"]) {
    const { stage, routes, dir, runtime } = build(t, base);
    assert.deepEqual(routes, ["playground.html", "en/playground.html"]);
    for (const route of routes) {
      const html = readFileSync(join(stage, route), "utf8");
      assert(html.includes(`data-lab="${base}${dir}/"`));
    }
    assert.equal(
      JSON.parse(readFileSync(join(runtime, "examples.json"))).examples[0].id,
      "first",
    );
  }
});
test("only a root or path prefix is accepted", (t) => {
  assert.throws(() => build(t, "../"), /Invalid site base/);
});
test("worker checks SDK declarations, offers completions and emits module JS", async (t) => {
  const { runtime } = build(t, "/");
  let message;
  const context = createContext({
    postMessage(value) {
      message = value;
    },
    fetch: async () => ({
      ok: true,
      json: () => JSON.parse(readFileSync(join(runtime, "types.json"))),
    }),
    importScripts(file) {
      runInContext(readFileSync(join(runtime, file), "utf8"), context);
    },
  });
  context.self = context;
  runInContext(readFileSync(join(runtime, "compiler.js"), "utf8"), context);
  const request = async (kind, code) => {
    await context.onmessage({ data: { id: 1, kind, code, pos: code.length } });
    assert.equal(message.error, undefined);
    return message.result;
  };
  const imports = await request(
    "imports",
    `
    // import "@simpludify/graphics";
    const text = "@simpludify/web";
    import type { Actor } from "@simpludify/core";
    export { Cooldown } from "@simpludify/gameplay/presets";
    const grid = await import(\`@simpludify/grid\`);
    import "./hero.svg?url";
  `,
  );
  assert.deepEqual(
    [...imports],
    [
      "@simpludify/core",
      "@simpludify/gameplay/presets",
      "@simpludify/grid",
      "./hero.svg?url",
    ],
  );
  const asset = 'import hero from "./hero.svg?url";console.log(hero)';
  const result = await request("emit", asset);
  assert.deepEqual(JSON.parse(result.map).sources, ["main.ts"]);
  assert.doesNotMatch(result.js, /sourceMappingURL/);
  const missing = await request("lint", asset.replace("hero.svg", "heor.svg"));
  assert.match(missing.errors[0].message, /TS2307.*heor/);
  const code =
    'import { Game } from "@simpludify/web"; const game: Game = new Game();';
  assert.match(
    (await request("emit", `${code} await game.run();`)).js,
    /await game.run/,
  );
  assert.match(
    (await request("lint", `${code} game.missing();`)).errors[0].message,
    /TS2339/,
  );
  assert(
    (await request("complete", `${code} game.`)).some(
      (item) => item.label === "run",
    ),
  );
});
