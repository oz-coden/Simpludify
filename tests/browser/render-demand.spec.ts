import { expect, test } from "@playwright/test";

const sdk = `/@fs/${process.cwd()}/packages/web/src/index.ts`;
test("on-demand frames keep stepping and redraw after changes", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading")).toBeVisible();
  const results = await page.evaluate(async (url) => {
    window.demo.dispose();
    const { Game, Box } = (await import(
      url
    )) as typeof import("@simpludify/web");
    let draws = 0;
    let frame: (t: number) => void = () => {};
    const game = new Game({
      renderMode: "on-demand",
      frames: {
        request(fn) {
          frame = fn;
          return 1;
        },
        cancel() {},
      },
      renderer: () => ({
        async init() {},
        resize() {},
        async prepare() {
          return {
            render() {
              draws++;
            },
            dispose() {},
          };
        },
        dispose() {},
      }),
    });
    const box = game.add(Box({ width: 10, height: 10 }));
    let updates = 0;
    game.engine.scene.onUpdate(() => {
      updates++;
    });
    await game.run();
    let t = 0;
    function step() {
      const before = draws;
      t += 16;
      frame(t);
      return draws - before;
    }
    const counts = [step(), step()];
    box.transform.x++;
    counts.push(step(), step());
    box.visual.color = 123;
    counts.push(step(), step());
    game.camera.x++;
    counts.push(step(), step());
    game.pause();
    game.requestRender();
    game.requestRender();
    counts.push(step(), step());
    box.enabled = false;
    counts.push(step(), step());
    game.resume();
    game.add(Box({ width: 3, height: 5 }));
    counts.push(step(), step());
    game.dispose();
    return { counts, updates };
  }, sdk);
  expect(results.updates).toBeGreaterThan(5);
  expect(results.counts).toEqual([0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]);
});

test("hidden virtual controls sleep, erase the last visual and retain live steps", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading")).toBeVisible();
  const result = await page.evaluate(async (url) => {
    window.demo.dispose();
    const { Game, Action, defineActions } = (await import(
      url
    )) as typeof import("@simpludify/web");
    let frame: (time: number) => void = () => {},
      draws = 0,
      updates = 0,
      t = 0;
    const game = new Game({
      renderMode: "on-demand",
      fixedStep: { step: 1 / 60 },
      frames: {
        request(cb) {
          frame = cb;
          return 1;
        },
        cancel() {},
      },
      renderer: () => ({
        async init() {},
        resize() {},
        dispose() {},
        async prepare() {
          return {
            render() {
              draws++;
            },
            dispose() {},
          };
        },
        prepareVirtualInput() {
          return { update() {}, dispose() {} };
        },
      }),
    });
    const keys = defineActions({ fire: Action.button() });
    const input = game.virtualInput;
    const fire = input.button(game.actions(keys), keys.fire, {
      visible: false,
      region: {
        kind: "custom",
        bounds: () => ({ x: 0, y: 0, width: 50, height: 50 }),
        contains: () => true,
      },
    });
    game.engine.scene.onUpdate(() => {
      updates++;
    });
    await game.run();
    const step = () => {
      const n = draws;
      t += 20;
      frame(t);
      return draws - n;
    };
    const counts = [step(), step()];
    fire.visible = true;
    counts.push(step(), step());
    input.visible = false;
    counts.push(step(), step());
    input.visible = true;
    counts.push(step());
    fire.dispose();
    counts.push(step(), step());
    game.dispose();
    return { counts, updates };
  }, sdk);
  expect(result.counts).toEqual([0, 0, 1, 1, 1, 0, 1, 1, 0]);
  expect(result.updates).toBeGreaterThan(5);
});

test("render phases bracket draws, allow viewport changes and stop at disposal", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading")).toBeVisible();
  const result = await page.evaluate(async (url) => {
    window.demo.dispose();
    const { Game } = (await import(url)) as typeof import("@simpludify/web");
    let frame: (time: number) => void = () => {};
    const events: string[] = [];
    const game = new Game<"a" | "b">({
      renderMode: "on-demand",
      frames: {
        request(cb) {
          frame = cb;
          return 1;
        },
        cancel() {},
      },
      renderer: () => ({
        async init() {},
        resize() {},
        dispose() {},
        async prepare() {
          return {
            render() {
              events.push("draw");
            },
            dispose() {},
          };
        },
      }),
    });
    let first = true;
    game.onBeforeRender(() => {
      events.push("before");
      if (first) {
        first = false;
        game.setViewport({ x: 0, y: 0, width: 120, height: 100 });
      }
    });
    game.onAfterRender((v) => events.push(`after ${v.viewport.width}`));
    game
      .scene("a", (c) => {
        let off: () => void;
        c.onBeforeRender(() => {
          events.push("a");
          off();
        });
        off = c.onBeforeRender(() => events.push("removed"));
        c.onAfterRender(() => events.push("painted"));
      })
      .scene("b", () => {});
    await game.run("a");
    const initial = events.splice(0);
    frame(16);
    const idle = events.splice(0);
    await game.changeScene("b");
    const changed = events.splice(0);
    game.onBeforeRender(() => game.dispose());
    game.onBeforeRender(() => events.push("late"));
    frame(32);
    return { initial, idle, changed, ending: events };
  }, sdk);
  expect(result.initial).toEqual([
    "before",
    "a",
    "draw",
    "painted",
    "after 120",
  ]);
  expect(result.idle).toEqual(["before", "a"]);
  expect(result.changed).toEqual(["before", "draw", "after 120"]);
  expect(result.ending).toEqual(["before"]);
});
