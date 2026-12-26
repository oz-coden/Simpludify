import { expect, test } from "@playwright/test";

const sdk = `/@fs/${process.cwd()}/packages/web/src/index.ts`;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading")).toBeVisible();
  await page.evaluate(() => window.demo.dispose());
});

test("a throwing FrameDriver cannot strand the host or its active scene", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game } = (await import(url)) as typeof import("@simpludify/web");
    const disposed: string[] = [],
      errors: string[] = [];
    const game = new Game({
      logging: { console: false },
      frames: {
        request: () => 17,
        cancel() {
          throw new Error("cancel failed");
        },
      },
      renderer: () => ({
        async init() {},
        resize() {},
        async prepare() {
          return {
            render() {},
            dispose() {
              disposed.push("scene");
            },
          };
        },
        dispose() {
          disposed.push("renderer");
        },
      }),
    });
    game.logger.subscribe((entry) =>
      errors.push((entry.cause as Error).message),
    );
    await game.run();
    game.dispose();
    game.dispose();
    return {
      disposed,
      errors,
      dead: game.engine.disposed,
      connected: game.element.isConnected,
      sources: game.engine.input.sourceCount,
    };
  }, sdk);
  expect(result).toEqual({
    disposed: ["scene", "renderer"],
    errors: ["cancel failed"],
    dead: true,
    connected: false,
    sources: 0,
  });
});

test("disposing a staged Scene interrupts its pending setup and releases the queue", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game } = (await import(url)) as typeof import("@simpludify/web");
    const game = new Game({
      logging: { console: false },
      frames: { request: () => 1, cancel() {} },
      renderer: () => ({
        async init() {},
        resize() {},
        async prepare() {
          return { render() {}, dispose() {} };
        },
        dispose() {},
      }),
    });
    game.scene("skip", ({ scene }) => {
      queueMicrotask(() => scene.dispose());
      return new Promise<void>(() => {});
    });
    game.scene("next", () => {});
    await game.run();
    const failed = game
      .changeScene("skip")
      .catch((e: { code: string }) => e.code);
    const next = game.changeScene("next").then(() => game.engine.scene.id);
    try {
      return await Promise.race([
        Promise.all([failed, next]),
        new Promise<string>((resolve) =>
          setTimeout(() => resolve("stalled"), 500),
        ),
      ]);
    } finally {
      game.dispose();
    }
  }, sdk);
  expect(result).toEqual(["SCENE_DISPOSED", "next"]);
});

test("rolls back a partially constructed host when observing its size fails", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game } = (await import(url)) as typeof import("@simpludify/web");
    const parent = document.createElement("div");
    document.body.append(parent);
    const observer = window.ResizeObserver;
    const calls: string[] = [];
    window.ResizeObserver = class extends observer {
      override observe() {
        throw new Error("observer failed");
      }
      override disconnect() {
        calls.push("disconnect");
        super.disconnect();
      }
    };
    try {
      new Game({
        parent,
        logging: { console: false },
        renderer: () => ({
          async init() {},
          resize() {},
          async prepare() {
            return { render() {}, dispose() {} };
          },
          dispose() {
            calls.push("renderer");
            throw new Error("secondary failure");
          },
        }),
      });
    } catch (error) {
      calls.push((error as Error).message);
    } finally {
      window.ResizeObserver = observer;
      parent.remove();
    }
    return { calls, children: parent.childElementCount };
  }, sdk);
  expect(result).toEqual({
    calls: ["disconnect", "renderer", "observer failed"],
    children: 0,
  });
});

test("a retained scene's old readiness wait ends on unmount even with a stalled renderer", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game } = (await import(url)) as typeof import("@simpludify/web");
    const disposed: string[] = [];
    const game = new Game({
      sceneRetention: "retain",
      frames: { request: () => 1, cancel() {} },
      renderer: () => ({
        async init() {},
        resize() {},
        dispose() {},
        async prepare(scene) {
          return {
            render() {},
            ready: () => new Promise<void>(() => {}),
            dispose() {
              disposed.push(scene.id);
            },
          };
        },
      }),
    });
    game.scene("a", () => {}).scene("b", () => {});
    await game.run("a");
    const home = game.engine.scene;
    const first = game
      .whenReady()
      .catch((error: { code: string }) => error.code);
    await game.changeScene("b");
    const code = await Promise.race([
      first,
      new Promise<string>((resolve) =>
        setTimeout(() => resolve("stalled"), 500),
      ),
    ]);
    await game.changeScene("a");
    const resumed = home === game.engine.scene;
    game.dispose();
    return { code, resumed, disposed };
  }, sdk);
  expect(result).toEqual({
    code: "GAME_DISPOSED",
    resumed: true,
    disposed: ["a", "b", "a"],
  });
});

test("uses structural renderer capabilities and defers draws requested by activation hooks", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game, CanvasPanel } = (await import(
      url
    )) as typeof import("@simpludify/web");
    const views: string[] = [],
      released: string[] = [];
    let saved: readonly import("@simpludify/web").WorldMaskRegion[] | undefined;
    let masked: string | undefined;
    const game = new Game({
      frames: { request: () => 1, cancel() {} },
      renderer: () => ({
        async init() {},
        resize() {},
        dispose() {},
        setWorldMask(scene, regions) {
          saved = regions;
          masked = scene.id;
        },
        prepareCanvasUI() {
          return {
            update() {},
            focus() {},
            dispose() {
              released.push("ui");
            },
          };
        },
        async prepare(scene) {
          return {
            render() {
              views.push(scene.id);
            },
            dispose() {
              released.push(scene.id);
            },
          };
        },
      }),
    });
    game.scene("one", () => {});
    game.scene("two", ({ scene, onActivate, canvasUI }) => {
      canvasUI(CanvasPanel([]));
      const region = { kind: "circle" as const, x: 5, y: 6, radius: 7 };
      game.setWorldMask([region], scene);
      region.x = 45;
      onActivate(() => game.setViewport({ x: 1, y: 1, width: 80, height: 60 }));
    });
    await game.run("one");
    views.length = 0;
    await game.changeScene("two");
    game.dispose();
    return { views, released, saved, masked };
  }, sdk);
  expect(result).toEqual({
    views: ["two"],
    released: ["one", "ui", "two"],
    saved: [{ kind: "circle", x: 5, y: 6, radius: 7 }],
    masked: "two",
  });
});

test("cancels stalled renderer preparation and disposes its late result once", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game } = (await import(url)) as typeof import("@simpludify/web");
    const calls: string[] = [];
    let finish = () => {};
    const game = new Game({
      logging: { console: false },
      frames: { request: () => 1, cancel() {} },
      renderer: () => ({
        async init() {},
        resize() {},
        dispose() {},
        prepare(scene) {
          const world = {
            render() {},
            dispose() {
              calls.push(scene.id);
            },
          };
          if (scene.id !== "slow") return Promise.resolve(world);
          queueMicrotask(() => scene.dispose());
          return new Promise((resolve) => {
            finish = () => resolve(world);
          });
        },
      }),
    });
    game.scene("slow", () => {}).scene("next", () => {});
    await game.run();
    const failed = game
      .changeScene("slow")
      .catch((e: { code: string }) => e.code);
    const next = game.changeScene("next");
    const code = await failed;
    await next;
    finish();
    await Promise.resolve();
    game.dispose();
    return { code, calls };
  }, sdk);
  expect(result).toEqual({
    code: "SCENE_DISPOSED",
    calls: ["default", "slow", "next"],
  });
});

test("startup publishes a single promise before renderer initialization can reenter run", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game } = (await import(url)) as typeof import("@simpludify/web");
    let starts = 0,
      frames = 0;
    let nested: Promise<void> | undefined;
    const game = new Game({
      frames: { request: () => ++frames, cancel() {} },
      renderer: () => ({
        async init() {
          if (++starts === 1) nested = game.run();
        },
        resize() {},
        async prepare() {
          return { render() {}, dispose() {} };
        },
        dispose() {},
      }),
    });
    const first = game.run();
    await first;
    await nested;
    game.dispose();
    return { starts, frames, shared: nested === first };
  }, sdk);
  expect(result).toEqual({ starts: 1, frames: 1, shared: true });
});
