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
