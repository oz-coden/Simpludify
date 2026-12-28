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
