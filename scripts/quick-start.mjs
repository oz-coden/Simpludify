import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";

function example(file) {
  const doc = readFileSync(file, "utf8");
  const code = doc.match(/```ts verify\n([\s\S]*?)\n```/);
  assert(code, `Missing quick start in ${file}`);
  return { code: code[1], html: doc.match(/```html\n([\s\S]*?)\n```/)?.[1] };
}

// Exercise the printed HTML and TS together, using only the external project's SDK.
export async function buildQuickStart(project) {
  const fixture = example("docs/en/getting-started.md");
  assert(fixture.html);
  assert.deepEqual(example("docs/ja/getting-started.md"), fixture);
  for (const file of [
    "README.md",
    "docs/ja/index.md",
    "docs/en/api/runtime.md",
    "docs/ja/api/runtime.md",
  ])
    assert.equal(
      example(file).code,
      fixture.code,
      `Quick start drift: ${file}`,
    );
  const root = join(project, "guide");
  mkdirSync(root);
  writeFileSync(join(root, "main.ts"), fixture.code);
  writeFileSync(join(root, "index.html"), fixture.html);
  await build({
    root,
    configFile: false,
    base: "./",
    logLevel: "error",
    build: { target: "es2022", outDir: join(project, "dist/guide") },
  });
}

export async function checkQuickStart(page, url) {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(url);
    const canvas = page.locator("#app .simpludify > canvas");
    await canvas.waitFor({ state: "visible", timeout: 10000 });
    const box = await canvas.boundingBox();
    assert(
      box &&
        box.width > 0 &&
        box.height > 0 &&
        box.y >= -1 &&
        box.y + box.height <= height + 1,
      `Canvas outside viewport: ${JSON.stringify(box)}`,
    );
    await page.locator("#app .simpludify").focus();
    const before = await canvas.screenshot();
    await page.keyboard.down("d");
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          let remaining = 6;
          function frame() {
            if (--remaining === 0) resolve();
            else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        }),
    );
    await page.keyboard.up("d");
    const after = await canvas.screenshot();
    assert(!before.equals(after), `Expected movement at width ${width}`);
  }
}
