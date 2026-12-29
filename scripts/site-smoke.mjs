import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { testBlockfall } from "./site-blockfall-test.mjs";
import { testCanvasUI } from "./site-canvas-test.mjs";
import { testCompatibility } from "./site-compatibility-test.mjs";
import { examples, pages } from "./site-config.mjs";
import { testGuides } from "./site-guides-test.mjs";
import { testSiteImages } from "./site-image-test.mjs";
import { testPrismRaid } from "./site-prism-raid-test.mjs";
import { testSDKIntegration } from "./site-sdk-integration-test.mjs";
import { serveSite } from "./site-server.mjs";
import { testSiteTheme } from "./site-theme-test.mjs";
import { testTween } from "./site-tween-test.mjs";

const { base } = JSON.parse(
  readFileSync("site-dist/site-manifest.json", "utf8"),
);
const remote = process.env.SITE_URL;
const server = remote ? undefined : await serveSite({ base, port: 0 });
const site = (remote ?? server.url).replace(/\/?$/, "/");
const browser = await chromium.launch({
  headless: true,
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
const results = [];
mkdirSync("test-results/site", { recursive: true });
try {
  await testSiteTheme(browser, site);
  await testCompatibility(browser, site);
  const sharedImages = await testSiteImages(browser, site);
  console.log(JSON.stringify({ sharedImages }));
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({
      viewport,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 400)
        failures.push(`${response.status()} ${response.url()}`);
    });
    page.on("requestfailed", (request) => {
      if (request.failure()?.errorText !== "net::ERR_ABORTED")
        failures.push(`${request.failure()?.errorText} ${request.url()}`);
    });
    await testGuides(page, site);
    for (const item of pages) {
      const response = await page.goto(site + item.route);
      assert.equal(response.status(), 200, item.route);
      await page.locator("article h1").waitFor();
      const language = page.locator("[data-language-link]");
      assert.equal(await language.count(), 1);
      if (
        item.route === "guides/gamepads.html" ||
        item.route === "en/gamepads.html"
      ) {
        await language.click();
        await page.waitForLoadState("load");
        assert.equal(
          new URL(page.url()).pathname,
          new URL(site).pathname +
            (item.lang === "ja" ? "en/gamepads.html" : "guides/gamepads.html"),
        );
        await page.locator("[data-language-link]").click();
        await page.waitForLoadState("load");
        assert.equal(
          new URL(page.url()).pathname,
          new URL(site).pathname + item.route,
        );
      }
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        true,
        `overflow ${item.route} ${viewport.width}`,
      );
      for (const theme of ["light", "dark"]) {
        if ((await page.locator("html").getAttribute("data-theme")) !== theme)
          await page.locator("[data-theme-toggle]").click();
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          true,
          `overflow ${theme} ${item.route}`,
        );
        if (item.route === "index.html")
          await page.screenshot({
            path: `test-results/site/home-${theme}-${viewport.width}.png`,
            fullPage: true,
          });
      }
    }
    await page.goto(site);
    if (viewport.width < 760) {
      await page.getByRole("button", { name: "目次", exact: true }).click();
      await page
        .locator("#sidebar")
        .getByRole("link", { name: "導入と最初のゲーム", exact: true })
        .click();
      await page.waitForURL("**/getting-started.html");
    }
    await page.locator("[data-theme-toggle]").click();
    const selected = await page.evaluate(
      () => document.documentElement.dataset.theme,
    );
    await page.reload();
    assert.equal(
      await page.evaluate(() => document.documentElement.dataset.theme),
      selected,
    );
    await page.goto(site + "examples.html");
    for (const example of examples) {
      const launch = page.locator(`[data-launch="${example.id}"]`);
      await launch.click();
      const element = await page.locator("iframe").elementHandle();
      const frame = await element.contentFrame();
      await frame.waitForSelector("canvas");
      if (example.id === "virtual-input") {
        await frame
          .getByRole("heading", { name: "Virtual input · move + aim" })
          .waitFor();
        await frame.waitForFunction(
          () => window.virtualLab?.game.engine.scene.state === "active",
        );
        await frame
          .getByRole("button", { name: "Stick: fixed", exact: true })
          .press("Enter");
        await frame
          .getByRole("button", { name: "Stick: floating", exact: true })
          .waitFor();
        await frame
          .getByRole("button", { name: "Hide input UI", exact: true })
          .press("Enter");
        assert.equal(
          await frame.evaluate(() => window.virtualLab.current.virtual.visible),
          false,
        );
        await frame
          .getByRole("button", { name: "Show input UI", exact: true })
          .press("Enter");
      } else if (example.id === "unified-input") {
        await frame
          .getByRole("heading", { name: "Unified input · 2 players" })
          .waitFor();
        await frame.locator(".simpludify").focus();
        const before = await frame
          .locator("canvas")
          .evaluate((canvas) => canvas.toDataURL());
        await page.keyboard.down("KeyD");
        await frame.waitForFunction(
          (before) => document.querySelector("canvas").toDataURL() !== before,
          before,
        );
        await page.keyboard.up("KeyD");
        await frame
          .getByRole("button", { name: "P1: Keyboard + pad", exact: true })
          .press("Enter");
        await frame
          .getByRole("button", { name: "P1: Pad only", exact: true })
          .waitFor();
      } else if (example.id === "sdk-integration") {
        await testSDKIntegration(frame);
      } else if (example.id === "tile-geometry") {
        await frame.waitForFunction(
          () => window.geometryDemo?.game.engine.scene.state === "active",
        );
        await frame.locator("#geometry").selectOption("triangle");
        await frame.waitForFunction(
          () => window.geometryDemo.terrain.geometry.kind === "triangle",
        );
        const p = await frame.evaluate(() => {
          const { game, terrain } = window.geometryDemo;
          game.setViewport();
          return game.worldToScreen(
            terrain.tileToWorld(4, 4, { center: true }),
          );
        });
        await frame.locator("canvas").tap({ position: { x: p.x, y: p.y } });
        await frame.waitForFunction(
          () =>
            window.geometryDemo.selected?.x === 4 &&
            window.geometryDemo.selected?.y === 4,
        );
        assert.equal(
          await frame.evaluate(() => window.geometryDemo.terrain.get(4, 4)),
          0xea739e,
        );
        await frame.locator("#paint").click();
        assert.equal(
          await frame.evaluate(() => window.geometryDemo.terrain.get(4, 4)),
          0x55d9d1,
        );
        await frame.locator("#hide").click();
        assert.equal(
          await frame.evaluate(() => window.geometryDemo.terrain.get(4, 4)),
          null,
        );
        await frame.locator("canvas").click({ position: { x: p.x, y: p.y } });
        const camera = await frame.evaluate(
          () => window.geometryDemo.game.camera.x,
        );
        await page.keyboard.down("KeyD");
        await frame.waitForFunction(
          (x) => window.geometryDemo.game.camera.x > x + 5,
          camera,
        );
        await page.keyboard.up("KeyD");
      } else if (example.id === "tween") {
        await testTween(frame, page);
      } else if (example.id === "prism-raid") {
        await testPrismRaid(frame, page, context, viewport.width);
      } else if (example.id === "blockfall") {
        await testBlockfall(frame, page, context, viewport.width);
      } else if (example.id === "canvas-ui") {
        await testCanvasUI(frame, page);
      } else if (example.id === "tilemap") {
        await frame.waitForFunction(
          () => window.tilemapDemo?.game.engine.scene.state === "active",
        );
        await frame.locator(".simpludify").focus();
        await page.keyboard.down("KeyD");
        await frame.waitForFunction(() => window.tilemapDemo.game.camera.x > 5);
        await frame.waitForFunction(
          () =>
            Math.abs(
              window.tilemapDemo.game.engine.scene.find("explorer").x - 434,
            ) < 1e-6 && window.tilemapDemo.world.tileDiagnostics.contacts > 0,
        );
        await page.keyboard.up("KeyD");
        const pixels = await frame.evaluate(() => {
          const { game, terrain } = window.tilemapDemo;
          game.pause();
          game.setViewport();
          const canvas = document.querySelector("canvas"),
            copy = document.createElement("canvas");
          copy.width = canvas.width;
          copy.height = canvas.height;
          const context = copy.getContext("2d");
          context.drawImage(canvas, 0, 0);
          const point = game.worldToScreen(
            terrain.tileToWorld(8, 9, { center: true }),
          );
          const ratio =
            canvas.width / game.element.getBoundingClientRect().width;
          return {
            terrainCollision: { ...window.tilemapDemo.world.tileDiagnostics },
            playerX: game.engine.scene.find("explorer").x,
            pixel: [
              ...context.getImageData(
                Math.round(point.x * ratio),
                Math.round(point.y * ratio),
                1,
                1,
              ).data,
            ].slice(0, 3),
            actors: game.engine.scene.actors.length,
            maps: game.renderer.tilemapDiagnostics.maps,
            textures: game.renderer.diagnostics.textures,
            refs: game.renderer.diagnostics.imageReferences,
            revision: terrain.revision,
            visits: game.renderer.tilemapDiagnostics.visitedCells,
          };
        });
        assert.deepEqual(pixels.pixel, [55, 99, 74]);
        assert.equal(pixels.playerX, 434);
        assert.ok(pixels.terrainCollision.contacts > 0);
        assert.ok(pixels.terrainCollision.candidateCells > 0);
        assert.equal(pixels.terrainCollision.unresolved, 0);
        assert.equal(pixels.actors, 4);
        assert.equal(pixels.maps, 3);
        assert.equal(pixels.textures, 2);
        assert.equal(pixels.refs, 4);
        await frame.getByRole("button", { name: "Paint under player" }).click();
        const edited = await frame.evaluate(async () => {
          const { game, terrain } = window.tilemapDemo;
          await game.whenReady();
          return {
            revision: terrain.revision,
            visits: game.renderer.tilemapDiagnostics.visitedCells,
          };
        });
        assert.equal(edited.revision, pixels.revision + 1);
        assert.equal(edited.visits, pixels.visits + 1);
        await frame.evaluate(() => window.tilemapDemo.game.resume());
        await frame.getByRole("button", { name: "Leave field →" }).click();
        await frame.getByRole("button", { name: "← Return to field" }).click();
        await frame.getByRole("heading", { name: "Tile trail" }).waitFor();
      } else if (example.id === "signal-run") {
        await frame
          .getByRole("button", { name: "Start run", exact: true })
          .click();
        await frame.waitForFunction(() => !!window.signalRun?.round);
        const x = await frame.evaluate(() => window.signalRun.round.player.x);
        const right = frame.getByRole("button", { name: "Right", exact: true });
        await right.scrollIntoViewIfNeeded();
        const box = await right.boundingBox();
        assert(box);
        const touch = await context.newCDPSession(page);
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [
            { x: box.x + box.width / 2, y: box.y + box.height / 2 },
          ],
        });
        await frame.waitForFunction(
          (before) => window.signalRun.round.player.x > before + 5,
          x,
        );
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await touch.detach();
        await frame.getByRole("button", { name: "Pause", exact: true }).click();
        assert.equal(
          await frame.evaluate(() => window.signalRun.game.paused),
          true,
        );
        await frame
          .getByRole("button", { name: "Resume", exact: true })
          .click();
        await frame
          .getByRole("button", { name: "Restart", exact: true })
          .click();
        await frame.waitForFunction(
          () => window.signalRun.round?.snapshot().score === 0,
        );
      } else {
        if (example.id === "ui-scenes") {
          await frame
            .getByRole("button", { name: "Visit the studio →" })
            .click();
          await frame.getByText("The studio", { exact: true }).waitFor();
        }
        if (example.id === "composition")
          await frame
            .getByRole("button", { name: "Add beacon", exact: true })
            .click();
        if (example.id === "input-bindings")
          await frame.locator(".simpludify").focus();
        else
          await frame.locator("canvas").click({ position: { x: 50, y: 450 } });
        const before = await frame.evaluate(() =>
          document.querySelector("canvas").toDataURL(),
        );
        await page.keyboard.down("KeyD");
        await frame.waitForFunction(
          (image) => document.querySelector("canvas").toDataURL() !== image,
          before,
        );
        await page.keyboard.up("KeyD");
      }
      assert.equal(await page.locator("iframe").count(), 1);
      const observeCleanup = async (targetFrame) => {
        if (example.id === "tween")
          await targetFrame.waitForFunction(
            () => window.tweenDemo?.game.engine.scene.state === "active",
            undefined,
            { polling: 50 },
          );
        await page.evaluate(() => {
          delete document.body.dataset.sampleCleanup;
        });
        await targetFrame.evaluate(() => {
          const game =
            window.virtualLab?.game ??
            window.inputLab?.game ??
            window.integration?.game ??
            window.geometryDemo?.game ??
            window.tweenDemo?.game ??
            window.canvasDemo?.game ??
            window.tilemapDemo?.game ??
            window.prismRaid?.game ??
            window.blockfall?.game ??
            window.signalRun?.game ??
            window.demo;
          const simulation = window.tweenDemo?.lab.simulation,
            display = window.tweenDemo?.lab.display;
          let disposalMilliseconds;
          if (window.tweenDemo) {
            game.pause();
            const dispose = game.dispose.bind(game);
            game.dispose = () => {
              const start = performance.now();
              try {
                return dispose();
              } finally {
                disposalMilliseconds = performance.now() - start;
              }
            };
          }
          window.addEventListener(
            "simpludify:dispose",
            () => {
              parent.document.body.dataset.sampleCleanup = JSON.stringify({
                hosts: document.querySelectorAll(".simpludify").length,
                ...(simulation
                  ? {
                      simulation: simulation.diagnostics.active,
                      display: display.diagnostics.active,
                      disposalMilliseconds,
                    }
                  : {}),
                ...(game
                  ? {
                      disposed: game.engine.disposed,
                      sources: game.engine.input.sourceCount,
                    }
                  : {}),
              });
            },
            { once: true },
          );
        });
      };
      const assertCleanup = async () => {
        const cleaned = JSON.parse(
          await page.evaluate(() => document.body.dataset.sampleCleanup),
        );
        assert.equal(cleaned.hosts, 0);
        if ("simulation" in cleaned) {
          assert.equal(cleaned.simulation, 0);
          assert.equal(cleaned.display, 0);
          console.log(JSON.stringify({ tweenCleanup: cleaned }));
        }
        if ("disposed" in cleaned) {
          assert.equal(cleaned.disposed, true);
          assert.equal(cleaned.sources, 0);
        }
      };
      if (example.id === "signal-run")
        await page.screenshot({
          path: `test-results/site/gallery-${viewport.width}.png`,
          fullPage: false,
        });
      await observeCleanup(frame);
      // Tween adds continuously changing visual fields. Software WebGL can block
      // actionability/teardown beyond 15s; use the same bounded budget as the
      // dedicated WebGL suite, only for this new sample's lifecycle actions.
      const lifecycleOptions =
        example.id === "tween" ? { timeout: 60_000 } : {};
      await page.locator("[data-restart]").click(lifecycleOptions);
      await assertCleanup();
      await page.frameLocator("iframe").locator("canvas").waitFor();
      const currentFrame = await (
        await page.locator("iframe").elementHandle()
      ).contentFrame();
      await observeCleanup(currentFrame);
      await page.locator("[data-stop]").click(lifecycleOptions);
      await assertCleanup();
      assert.equal(await page.locator("iframe").count(), 0);
      assert.equal(
        await launch.evaluate((button) => button === document.activeElement),
        true,
      );
    }
    assert.deepEqual(failures, []);
    results.push({
      viewport,
      pages: pages.length,
      samples: examples.length,
      keyboard: true,
      syntheticTouch: true,
      theme: true,
      hostCleanupAll: true,
      inspectedEngineCleanup: [
        "tile-geometry",
        "tween",
        "canvas-ui",
        "tilemap",
        "prism-raid",
        "blockfall",
        "ui-scenes",
        "signal-run",
      ],
      failures,
    });
    await context.close();
  }
  // Pinned Pixi may fall back to Canvas2D. Check the minimal example without WebGL,
  // then disable all contexts to exercise the user-facing startup failure.
  const noGl = await browser.newContext();
  const noGlPage = await noGl.newPage();
  noGlPage.setDefaultTimeout(15_000);
  await noGlPage.addInitScript(() => {
    Object.defineProperty(navigator, "gpu", { get: () => undefined });
    for (const prototype of [
      HTMLCanvasElement.prototype,
      typeof OffscreenCanvas === "undefined"
        ? undefined
        : OffscreenCanvas.prototype,
    ]) {
      if (!prototype) continue;
      const get = prototype.getContext;
      prototype.getContext = function (kind, ...args) {
        return String(kind).includes("webgl")
          ? null
          : get.call(this, kind, ...args);
      };
    }
  });
  await noGlPage.goto(site + "play/character/index.html");
  await noGlPage.locator("canvas").waitFor();
  assert.equal(
    await noGlPage.evaluate(
      () => !!document.querySelector("canvas").getContext("2d"),
    ),
    true,
  );
  await noGlPage.goto(`${site}play/canvas-ui/index.html`);
  await testCanvasUI(noGlPage, noGlPage);
  await noGl.close();
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "gpu", { get: () => undefined });
    HTMLCanvasElement.prototype.getContext = () => null;
    if (typeof OffscreenCanvas !== "undefined")
      OffscreenCanvas.prototype.getContext = () => null;
  });
  await page.goto(site + "play/character/index.html");
  await page
    .getByRole("heading", {
      name: "サンプルを起動できませんでした / Unable to start",
    })
    .waitFor();
  assert.equal(await page.locator(".simpludify").count(), 0);
  await context.close();
  const report = {
    site,
    served: remote ? "published" : "local",
    browser: browser.version(),
    sharedImages,
    results,
    startupFailureFallback: true,
    webglUnavailableCharacterCanvasFallback: true,
  };
  writeFileSync(
    "test-results/site/result.json",
    `${JSON.stringify(report, null, 2)}\n`,
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  await server?.close();
}
