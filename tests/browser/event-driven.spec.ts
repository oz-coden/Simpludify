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

test("timed requests share one clock and leave presentation tweens running on their own", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game, Tween, Box } = (await import(
      url
    )) as typeof import("@simpludify/web");
    let frame: FrameRequestCallback | undefined;
    let failNext = false;
    const updates: number[] = [],
      paints: number[] = [];
    const game = new Game({
      renderMode: "event-driven",
      maxDelta: 0.25,
      speed: 2,
      logging: { console: false },
      frames: {
        request(fn) {
          if (failNext) throw Error("Frame driver stopped");
          if (frame) throw Error("Two pending frames");
          frame = fn;
          return 1;
        },
        cancel() {
          frame = undefined;
        },
      },
      renderer: () => ({
        async init() {},
        resize() {},
        async prepare() {
          return {
            render() {
              paints.push(box.transform.x);
            },
            dispose() {},
          };
        },
        dispose() {},
      }),
    });
    const box = game.add(Box({ width: 10, height: 10 }));
    const x = Tween.bind({
      target: box.transform,
      key: "x",
      read: () => box.transform.x,
      write(value) {
        box.transform.x = value;
      },
    });
    const flush = (time: number) => {
      const callback = frame;
      if (!callback) throw Error("Missing frame");
      frame = undefined;
      callback(time);
      return [box.transform.x, updates.length, !!frame];
    };
    let release: (() => void) | undefined;
    game.engine.scene.onUpdate((dt) => {
      updates.push(dt);
      if (dt > 0 && release) {
        release();
        release = undefined;
        game.presentationTweens.play(Tween.to(x, 4, { duration: 0.5 }));
      }
    });
    await game.run();
    const first = game.requestContinuousFrames();
    release = game.requestContinuousFrames();
    first();
    first();
    game.requestRender();
    const start = flush(1000);
    const move = flush(1125);
    const tail = flush(1250);
    game.element.dispatchEvent(new Event("click"));
    const input = flush(1375);
    const end = flush(1500);
    const finalPaint = paints.at(-1);
    const sim = game.tweens.play(Tween.to(x, 8, { duration: 0.5 }));
    const next = flush(60000);
    const stepped = flush(60125);
    sim.pause();
    const stopped = flush(60250);
    sim.resume();
    const resumed = flush(90000);
    const done = flush(96000);
    const display = game.presentationTweens.play(
      Tween.to(x, 12, { duration: 0.25 }),
    );
    game.pause();
    flush(97000);
    const whilePaused = flush(97125);
    game.presentationTweens.speed = 0;
    const frozen = flush(97250);
    game.presentationTweens.speed = 1;
    const restarted = flush(98000);
    const complete = flush(98125);
    game.resume();
    const manual = game.presentationTweens.play(
      Tween.to(x, 20, { duration: 3 }),
    );
    manual.pause();
    flush(99000);
    manual.finish();
    const finished = flush(99125);
    const last = paints.at(-1);
    failNext = true;
    const pending = game.presentationTweens.play(Tween.delay(1));
    const failed = [game.engine.disposed, pending.state];
    game.dispose();
    return {
      failed,
      start,
      move,
      tail,
      input,
      end,
      finalPaint,
      next,
      stepped,
      stopped,
      resumed,
      done,
      whilePaused,
      frozen,
      restarted,
      complete,
      finished,
      last,
      state: display.state,
      updates,
    };
  }, sdk);
  expect(result).toEqual({
    start: [0, 1, true],
    move: [1, 2, true],
    tail: [2, 2, true],
    input: [3, 3, true],
    end: [4, 3, false],
    finalPaint: 4,
    next: [4, 4, true],
    stepped: [6, 5, true],
    stopped: [6, 5, false],
    resumed: [6, 6, true],
    done: [8, 7, false],
    whilePaused: [10, 7, true],
    frozen: [10, 7, false],
    restarted: [10, 7, true],
    complete: [12, 7, false],
    finished: [20, 7, false],
    failed: [true, "cancelled"],
    last: 20,
    state: "completed",
    updates: [0, 0.25, 0, 0, 0.25, 0, 0.5],
  });
});

test("timed frames follow scene retention, visibility, pause and disposal", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game, Tween } = (await import(
      url
    )) as typeof import("@simpludify/web");
    const queue = new Map<number, FrameRequestCallback>();
    const updates: number[] = [];
    let handle = 0;
    const game = new Game({
      renderMode: "event-driven",
      maxDelta: 0.25,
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
          return { render() {}, dispose() {} };
        },
        dispose() {},
      }),
    });
    function flush(time: number) {
      const callbacks = [...queue.values()];
      queue.clear();
      for (const fn of callbacks) fn(time);
      return [callbacks.length, queue.size, updates.length];
    }
    let release = () => {};
    game.scene(
      "run",
      (ctx) => {
        release = ctx.requestContinuousFrames();
        ctx.onUpdate((dt) => updates.push(dt));
      },
      { retention: "retain" },
    );
    game.scene("idle", () => {});
    game.scene("error", (ctx) => {
      ctx.requestContinuousFrames();
      ctx.presentationTweens.play(Tween.delay(1));
      throw Error("reject preparation");
    });
    await game.run("idle");
    await game.changeScene("error").catch(() => {});
    const failed = flush(0);
    await game.changeScene("run");
    const entered = flush(500);
    const stale = queue.get(handle);
    await game.changeScene("idle");
    stale?.(625);
    const inactive = flush(750);
    await game.changeScene("run");
    const retained = flush(5000);
    flush(5125);
    const hide = (hidden: boolean) => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: hidden,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    hide(true);
    const hidden = flush(10000);
    hide(false);
    const restored = flush(20000);
    Reflect.deleteProperty(document, "hidden");
    game.pause();
    const paused = flush(20125);
    game.resume();
    const resumed = flush(30000);
    const last = queue.get(handle);
    game.dispose();
    last?.(30125);
    release();
    release();
    return {
      failed,
      entered,
      inactive,
      retained,
      hidden,
      restored,
      paused,
      resumed,
      disposed: flush(31000),
      updates,
    };
  }, sdk);
  expect(result).toEqual({
    failed: [0, 0, 0],
    entered: [1, 1, 1],
    inactive: [0, 0, 1],
    retained: [1, 1, 2],
    hidden: [0, 0, 3],
    restored: [1, 1, 4],
    paused: [1, 0, 4],
    resumed: [1, 1, 5],
    disposed: [0, 0, 5],
    updates: [0, 0, 0.125, 0, 0],
  });
});

test("a CSS-sized parent can shrink below the default minimum without changing world coordinates", async ({
  page,
}) => {
  const result = await page.evaluate(async (url) => {
    const { Game } = (await import(url)) as typeof import("@simpludify/web");
    document.documentElement.style.fontSize = "20px";
    const parent = document.createElement("main");
    parent.style.cssText = "width:300px; aspect-ratio:10/7";
    document.body.append(parent);
    const game = new Game({
      parent,
      renderMode: "event-driven",
      resolution: { width: 640, height: 448 },
      pixelRatio: 2,
    });
    const standard = game.element.clientHeight;
    parent.style.setProperty("--s-min-height", "0");
    await game.run();
    const canvas = game.element.querySelector("canvas");
    if (!canvas) throw Error("Missing game canvas");
    const read = () => {
      const rect = game.element.getBoundingClientRect();
      const center = game.pointerToWorld({
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      });
      return [
        parent.clientHeight,
        game.element.clientHeight,
        game.viewport.height,
        canvas.height,
        Math.round(center.x),
        Math.round(center.y),
      ];
    };
    const compact = read();
    parent.style.width = "200px";
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const narrow = read();
    game.dispose();
    return { standard, compact, narrow };
  }, sdk);
  expect(result).toEqual({
    standard: 400,
    compact: [210, 210, 210, 420, 320, 224],
    narrow: [140, 140, 140, 280, 320, 224],
  });
});
