import { expect, test } from "@playwright/test";

const sdk = `/@fs/${process.cwd()}/packages/web/src/index.ts`;

// Isolate frame counts from the example game's renderer and input listeners.
test.beforeEach(async ({ page }) => {
  await page.route("/board.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Board</title><body></body>",
    }),
  );
  await page.goto("/board.html");
});

test("event-driven input and presentation sleep between bursts", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game, Box, RenderMode, Action, defineActions, KeyCode } =
      (await import(url)) as typeof import("@simpludify/web");
    const queue = new Map<number, FrameRequestCallback>();
    let handle = 0,
      draws = 0,
      redraw = false;
    const game = new Game({
      renderMode: RenderMode.EventDriven,
      frames: {
        request(fn) {
          queue.set(++handle, fn);
          return handle;
        },
        cancel(id) {
          queue.delete(id);
        },
      },
      renderer: () => ({
        async init() {},
        resize() {},
        async prepare() {
          return {
            render() {
              draws++;
              if (redraw) {
                redraw = false;
                game.requestRender();
              }
            },
            dispose() {},
          };
        },
        dispose() {},
      }),
    });
    const actions = defineActions({ tap: Action.button() });
    const controls = game.actions(actions, { tap: { keys: [KeyCode.Space] } });
    const updates: number[][] = [];
    const box = game.add(Box({ width: 10, height: 10 }));
    game.engine.scene.onUpdate((dt) => {
      const tap = controls.button(actions.tap);
      updates.push([dt, tap.pressCount, tap.releaseCount]);
      if (tap.pressCount) game.requestRender();
    });
    const flush = (time: number) => {
      const pending = [...queue.values()];
      queue.clear();
      for (const fn of pending) fn(time);
      return [pending.length, draws, queue.size, updates.length];
    };
    game.scene("next", () => {});
    await game.run();
    const idle = flush(0);
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Space", bubbles: true }),
    );
    document.body.dispatchEvent(
      new PointerEvent("pointermove", { bubbles: true }),
    );
    const unrelated = queue.size;
    game.requestRender();
    game.requestRender();
    const visual = flush(10);
    game.requestRender();
    for (const type of ["keydown", "keyup"])
      game.element.dispatchEvent(
        new KeyboardEvent(type, { code: "Space", bubbles: true }),
      );
    const key = flush(30);
    box.transform.x++;
    for (let i = 0; i < 5; i++)
      game.element.dispatchEvent(
        new PointerEvent("pointermove", { bubbles: true }),
      );
    const pointer = flush(3_600_000);
    redraw = true;
    game.requestRender();
    const reentrant = [flush(3_600_016), flush(3_600_032)];

    const hide = (hidden: boolean) => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: hidden,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    game.element.dispatchEvent(new Event("click"));
    const stale = queue.get(handle);
    hide(true);
    game.requestRender();
    const hidden = queue.size;
    hide(false);
    stale?.(3_600_048);
    const restored = flush(3_600_064);
    Reflect.deleteProperty(document, "hidden");

    game.requestRender();
    await game.changeScene("next");
    const switched = flush(3_600_080);
    game.requestRender();
    const late = queue.get(handle);
    game.dispose();
    late?.(3_600_096);
    game.element.dispatchEvent(new Event("click"));
    window.dispatchEvent(new Event("pageshow"));
    const disposed = flush(3_600_112);
    return {
      idle,
      unrelated,
      visual,
      key,
      pointer,
      updates,
      reentrant,
      hidden,
      restored,
      switched,
      disposed,
    };
  }, sdk);
  // Each flush reports callbacks consumed, total draws, pending callbacks and updates.
  expect(result).toEqual({
    idle: [0, 1, 0, 0],
    unrelated: 0,
    visual: [1, 2, 0, 0],
    key: [1, 3, 0, 1],
    pointer: [1, 4, 0, 2],
    updates: [
      [0, 1, 1],
      [0, 0, 0],
    ],
    reentrant: [
      [1, 5, 1, 2],
      [1, 6, 0, 2],
    ],
    hidden: 0,
    restored: [1, 7, 0, 2],
    switched: [0, 8, 0, 2],
    disposed: [0, 8, 0, 2],
  });
});

test("event-driven games reject clock-dependent playback and fixed steps", async ({
  page,
}) => {
  const codes = await page.evaluate(async (url) => {
    const { Game, EngineError, RenderMode } = (await import(
      url
    )) as typeof import("@simpludify/web");
    const renderMode = RenderMode.EventDriven;
    const game = new Game({ renderMode });
    function code(run: () => void) {
      try {
        run();
      } catch (err) {
        if (err instanceof EngineError) return err.code;
        throw err;
      }
    }
    const fixed = code(() => new Game({ renderMode, fixedStep: {} }).dispose());
    const playback = code(() =>
      game.playReplay({}, { scene: game.engine.scene, controllers: {} }),
    );
    game.dispose();
    return { fixed, playback };
  }, sdk);
  expect(codes).toEqual({ fixed: "INVALID_VALUE", playback: "REPLAY_STATE" });
});

test("a resource can request a redraw as the first presentation finishes", async ({
  page,
}) => {
  const counts = await page.evaluate(async (url) => {
    const { Game, RenderMode } = (await import(
      url
    )) as typeof import("@simpludify/web");
    let draws = 0,
      frames = 0,
      updates = 0;
    const game = new Game({
      renderMode: RenderMode.EventDriven,
      frames: {
        request(fn) {
          frames++;
          return requestAnimationFrame(fn);
        },
        cancel(id) {
          cancelAnimationFrame(id);
        },
      },
      renderer: () => ({
        async init() {},
        resize() {},
        async prepare() {
          return {
            render() {
              if (++draws === 1) queueMicrotask(() => game.requestRender());
            },
            dispose() {},
          };
        },
        dispose() {},
      }),
    });
    game.engine.scene.onUpdate(() => {
      updates++;
    });
    await game.run();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const ready = { draws, frames, updates };
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
    await new Promise(requestAnimationFrame);
    game.dispose();
    return { ready, restored: { draws, frames, updates } };
  }, sdk);
  expect(counts).toEqual({
    ready: { draws: 2, frames: 1, updates: 0 },
    restored: { draws: 3, frames: 2, updates: 0 },
  });
});
