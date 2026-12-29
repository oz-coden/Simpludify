import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { chromium } from "playwright";
import { serveSite } from "../site-server.mjs";

const deployed = process.env.SITE_URL;
const { base, playground } = deployed
  ? { base: new URL(deployed).pathname }
  : JSON.parse(readFileSync("site-dist/site-manifest.json", "utf8"));
const output = "test-results/site";
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {}),
  args: [
    "--enable-webgl",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const server = deployed ? undefined : await serveSite({ base, port: 0 });
const url = deployed ?? server.url;
const page = await browser.newPage();
page.setDefaultTimeout(deployed ? 30000 : 15000);
const errors = [];
page.on("pageerror", (error) => {
  if (error.message !== "fixture fault") errors.push(error.message);
});
page.on("response", (response) => {
  if (response.status() >= 400)
    errors.push(`${response.status()} ${response.url()}`);
});
const phases = page.locator(
  '#state:is([data-phase="done"],[data-phase="error"])',
);
async function finished() {
  await phases.waitFor();
  assert.equal(
    await phases.getAttribute("data-phase"),
    "done",
    await page.locator("#logs").textContent(),
  );
}
async function edit(text) {
  await page.locator(".cm-content").focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}
async function workflow() {
  await page.goto(`${url}getting-started.html`);
  assert.equal(await page.locator("[data-play-example]").count(), 1);
  assert.equal(
    await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((r) => r.name.includes("typescript.js")),
    ),
    false,
  );
  await page.locator("[data-play-example]").click();
  await finished();
  const frame = page.frameLocator("iframe");
  assert.equal(
    await page.locator("iframe").getAttribute("sandbox"),
    "allow-scripts",
  );
  await page.click("#inspect");
  await frame.locator("canvas").first().click();
  await page.keyboard.down("d");
  await page.waitForFunction(
    () =>
      Number(
        /Transform\s+x ([\d.]+)/.exec(
          document.querySelector("#actors").textContent,
        )?.[1],
      ) > 400,
  );
  await page.keyboard.up("d");
  await page.waitForFunction(() =>
    document.querySelector("#actors").textContent.includes("Motion"),
  );
  assert.match(await page.locator("#actors").textContent(), /speed 180/);
  const x = async () =>
    Number(
      /Transform\s+x ([\d.]+)/.exec(
        await page.locator("#actors").textContent(),
      )?.[1],
    );
  assert((await x()) > 400, "WASD should move Character");
  await page.click("#pause");
  await page.locator("#step:enabled").waitFor();
  await page.click("#stop");
  assert.equal(await page.locator("iframe").count(), 0);
  await edit(
    'import { Game } from "@simpludify/web";\nconst game = new Game();\ngame.',
  );
  await page.keyboard.press("Control+Space");
  await page.locator(".cm-tooltip-autocomplete").waitFor();
  assert.match(
    await page.locator(".cm-tooltip-autocomplete").textContent(),
    /run|add|actions/,
  );
  await page.keyboard.press("Escape");
  await edit(
    'import { Character } from "@simpludify/web";\nCharacter({ speed: "fast" });',
  );
  await page.click("#run");
  await phases.waitFor();
  assert.match(await page.locator("#logs").textContent(), /main\.ts:2.*TS2322/);
  assert.equal(await page.locator("iframe").count(), 0);
  await edit('console.log("draft <b>text</b>");');
  await page.keyboard.press("ControlOrMeta+Enter");
  await finished();
  assert.equal(await page.locator("#logs b").count(), 0);
  assert.match(await page.locator("#logs").textContent(), /draft <b>text/);
  await page.reload();
  await page.locator("#run:enabled").waitFor();
  assert.equal(await page.locator("iframe").count(), 0);
  assert.match(await page.locator(".cm-content").textContent(), /draft/);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.click("#share");
  await page.waitForFunction(() =>
    document.getElementById("notice").textContent.includes("コピー"),
  );
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(shared, /#code=/);
  await page.goto(
    `${url}en/playground.html${new URL(shared).search}${new URL(shared).hash}`,
  );
  await page.locator("#run:enabled").waitFor();
  assert.equal(await page.locator("iframe").count(), 0);
  assert.match(await page.locator(".cm-content").textContent(), /draft/);
  await edit(
    "type Label = string;\n\nconst message: Label = 'fixture fault';\nthrow new Error(message);",
  );
  await page.click("#run");
  await page.locator('#state[data-phase="error"]').waitFor();
  assert.match(
    await page.locator("#logs").textContent(),
    /main\.ts:4:\d+.*fixture fault/,
  );
  await edit('import icon from "./playre.svg?url";console.log(icon);');
  await page.click("#run");
  await page.locator('#state[data-phase="error"]').waitFor();
  assert.match(
    await page.locator("#logs").textContent(),
    /main\.ts:1.*TS2307.*playre/,
  );
  assert.equal(await page.locator("iframe").count(), 0);
  await edit("console.log(self.origin);");
  await page.click("#run");
  await finished();
  assert.equal((await page.locator("#logs").textContent()).trim(), "null");
  // A shared draft survives translation and reload without replacing the ordinary draft.
  const sharedId = await page.locator("#samples").inputValue();
  assert.match(sharedId, /^shared-/);
  await page.click("#language");
  await page.waitForURL(
    (u) =>
      u.pathname === new URL("playground.html", url).pathname &&
      u.hash.startsWith("#code="),
  );
  await page.locator("#run:enabled").waitFor();
  await page.reload();
  await page.locator("#run:enabled").waitFor();
  assert.match(await page.locator(".cm-content").textContent(), /self.origin/);
  assert.equal(await page.locator("iframe").count(), 0);
  await page.selectOption("#samples", "getting-started-1");
  assert.match(await page.locator(".cm-content").textContent(), /draft/);
  await page.selectOption("#samples", sharedId);
  assert.match(await page.locator(".cm-content").textContent(), /self.origin/);
  page.once("dialog", (d) => d.accept());
  await page.click("#reset");
  await page.waitForFunction(() =>
    document.querySelector(".cm-content").textContent.includes("draft"),
  );
  assert.equal(await page.locator("iframe").count(), 0);
  assert.equal(
    await page.locator('#samples option[value^="shared-"]').count(),
    0,
  );
  await page.selectOption("#samples", "concepts-1");
  await finished();
  await page.click("#inspect");
  await page.waitForFunction(() =>
    document.querySelector("#actors").textContent.includes("courier"),
  );
  await page.click("#pause");
  await page.locator("#step:enabled").waitFor();
  const frozen = await x();
  await page.click("#step");
  await page.waitForFunction(
    (start) =>
      Number(
        /Transform\s+x ([\d.]+)/.exec(
          document.querySelector("#actors").textContent,
        )?.[1],
      ) > start,
    frozen,
  );
  assert(
    Math.abs((await x()) - frozen - 80 / 60) < 0.02,
    "one frame of 80 units/s",
  );
  await page.selectOption("#samples", "en/sprites-1");
  await finished();
  const download = page.waitForEvent("download");
  await page.click("#zip");
  const path = `${output}/playground.zip`;
  await (await download).saveAs(path);
  const zip = unzipSync(readFileSync(path));
  assert(zip["hero.svg"] && zip["index.html"]);
  assert.match(strFromU8(zip["main.ts"]), /hero\.svg\?url/);
  assert(
    JSON.parse(strFromU8(zip["package.json"])).dependencies["@simpludify/web"],
  );
  await edit(
    [
      '// import "@simpludify/web";',
      'console.log("./hero.svg?url");',
      "const sdk = await import(`@simpludify/core`);",
      "console.log(sdk.ENGINE_VERSION);",
    ].join("\n"),
  );
  const editedDownload = page.waitForEvent("download");
  await page.click("#zip");
  const editedPath = `${output}/playground-edited.zip`;
  await (await editedDownload).saveAs(editedPath);
  const files = unzipSync(readFileSync(editedPath));
  assert(!files["hero.svg"]);
  assert.deepEqual(
    Object.keys(JSON.parse(strFromU8(files["package.json"])).dependencies),
    ["@simpludify/core"],
  );
  page.once("dialog", (d) => d.accept());
  await page.click("#reset");
  await finished();
  await page.selectOption("#samples", "guides/movement-3");
  await finished();
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    await page.click("[data-theme-toggle]");
    const content = page.locator(".cm-content");
    await content.focus();
    await page.keyboard.press("ControlOrMeta+Home");
    await page.keyboard.press("ControlOrMeta+End");
    await page.waitForFunction(() => {
      const rect = (selector) =>
        document.querySelector(selector).getBoundingClientRect();
      const area = rect("#editor"),
        last = Array.from(document.querySelectorAll(".cm-content .cm-line"))
          .at(-1)
          ?.getBoundingClientRect();
      if (!last) return false;
      return (
        area.bottom <= rect("#editor + .bottom").top + 1 &&
        rect(".cm-editor").bottom <= area.bottom + 1 &&
        last.top >= area.top - 1 &&
        last.bottom <= area.bottom + 1
      );
    });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `overflow: ${width}`,
    );
  }
  await page.selectOption("#samples", "guides/input-3");
  await finished();
  assert.equal(await page.locator("#pause").isDisabled(), true);
  assert.equal(await page.locator("#placeholder").isVisible(), true);
  // The final stop can occur after the entry module has already resolved.
  await edit(
    'import {Game} from "@simpludify/web"; const game = new Game(); await game.run(); setTimeout(()=>{game.dispose(); console.log("released");},150);',
  );
  await page.click("#run");
  await finished();
  await page.waitForFunction(
    () =>
      document.querySelector("#logs").textContent.includes("released") &&
      document.querySelector("#pause").disabled &&
      !document.querySelector("#placeholder").hidden,
  );
  assert.equal(await page.locator("#state").textContent(), "完了");
  // The cap protects the host until Clear starts a new batch.
  await edit(
    'for(let i=0;i<210;i++) console.log(i); setInterval(()=>console.log("new batch"),100);',
  );
  await page.click("#run");
  await finished();
  assert.equal(await page.locator("#logs div").count(), 200);
  await page.click("#clear");
  await page.waitForFunction(() =>
    document.querySelector("#logs").textContent.includes("new batch"),
  );
  page.once("dialog", (d) => d.accept());
  await page.click("#reset");
  await finished();
  await page.selectOption("#samples", "getting-started-1");
  assert.match(await page.locator(".cm-content").textContent(), /draft/);
  page.once("dialog", (d) => d.accept());
  await page.click("#reset");
  await finished();
  await page.click("#original");
  await page.waitForURL("**/getting-started.html#example-1");
}

async function startCapture() {
  const preview = page.frameLocator("iframe");
  await preview
    .getByRole("button", { name: /Assign input|入力を割り当てる/ })
    .click();
  const cancel = preview.getByRole("button", { name: /Cancel|キャンセル/ });
  await cancel.waitFor();
  return { cancel, surface: preview.locator("canvas").first() };
}

async function catalog() {
  const { examples, versions } = JSON.parse(
    readFileSync(`site-dist/${playground}/examples.json`, "utf8"),
  );
  await page.goto(`${url}playground.html`);
  await finished();
  assert.equal(await page.locator("#samples option").count(), examples.length);
  const results = [];
  const unchecked = new Set(["@simpludify/core", "@simpludify/runtime"]);
  for (const { id, code } of examples) {
    try {
      await page.selectOption("#samples", id);
      if (id.endsWith("input-bindings-2")) {
        const { surface } = await startCapture();
        await surface.click();
        await page.keyboard.press("k");
        await finished();
        assert.match(
          await page.locator("#logs").textContent(),
          /"device":"(mouse|keyboard)"/,
        );
        await page.click("#run");
        const { cancel } = await startCapture();
        await cancel.click();
        await finished();
        assert.match(await page.locator("#logs").textContent(), /undefined/);
      } else await finished();
      await page.waitForTimeout(60);
      assert.equal(
        await page.locator("#logs .error").count(),
        0,
        await page.locator("#logs").textContent(),
      );
      assert.equal(await phases.getAttribute("data-phase"), "done");
      // Export one standalone project per portable entry. Ensure the ZIP
      // doesn't pull the aggregate into a minimal simulation or vice versa.
      for (const name of unchecked) {
        const imports = [
          ...code.matchAll(/from ["'](@simpludify\/[^"']+)["']/g),
        ];
        if (!imports.length || !imports.every((match) => match[1] === name))
          continue;
        const download = page.waitForEvent("download");
        await page.click("#zip");
        const path = `${output}/playground-${name.split("/")[1]}.zip`;
        await (await download).saveAs(path);
        const archive = unzipSync(readFileSync(path));
        const pkg = JSON.parse(strFromU8(archive["package.json"]));
        assert(versions[name]);
        assert.deepEqual(pkg.dependencies, { [name]: versions[name] });
        assert.equal(strFromU8(archive["main.ts"]).trim(), code.trim());
        unchecked.delete(name);
      }
      results.push({ id, pass: true });
      if (results.length % 25 === 0)
        console.log(`Playground: ${results.length}/${examples.length}`);
    } catch (error) {
      console.error(id, error.message);
      results.push({ id, pass: false, error: error.message });
    }
  }
  writeFileSync(
    `${output}/playground.json`,
    JSON.stringify({ base, results, errors }, null, 2),
  );
  assert.deepEqual(
    results.filter((row) => !row.pass),
    [],
  );
  assert.deepEqual([...unchecked], []);
  console.log(`Playground: ${results.length} examples passed at ${base}`);
}
try {
  await workflow();
  console.log(
    "Playground editing, input, storage, sharing, ZIP and responsive layout passed.",
  );
  if (!deployed) await catalog();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
