import { expect, type Page, test } from "@playwright/test";
import type { CharacterActor } from "@simpludify/web";
import { cancelTouches } from "../helpers/touch";

const url = `/@fs/${process.cwd()}/tests/browser/canvas-ui-fixture.ts`;
const sample = `/@fs/${process.cwd()}/examples/canvas-ui/main.ts`;
async function center(page: Page, key: "hold" | "click") {
  return page.evaluate(
    (key) => window.canvasProbe.center(window.canvasProbe[key]),
    key,
  );
}
async function boot(page: Page) {
  await page.evaluate(async (url) => {
    window.canvasProbe = await (await import(url)).canvasFixture();
  }, url);
}
for (const fallback of [false, true])
  test.describe(fallback ? "Canvas UI Canvas2D" : "Canvas UI WebGL", () => {
    const errors: string[] = [];
    test.beforeEach(async ({ page }) => {
      errors.length = 0;
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      if (fallback)
        await page.addInitScript(() => {
          Object.defineProperty(navigator, "gpu", { get: () => undefined });
          for (const p of [
            HTMLCanvasElement.prototype,
            typeof OffscreenCanvas === "undefined"
              ? undefined
              : OffscreenCanvas.prototype,
          ]) {
            if (!p) continue;
            const get = p.getContext;
            p.getContext = function (
              this: HTMLCanvasElement | OffscreenCanvas,
              k: string,
              ...args: unknown[]
            ) {
              return k.includes("webgl")
                ? null
                : Reflect.apply(get, this, [k, ...args]);
            } as typeof p.getContext;
          }
        });
      await page.goto("/");
      await page.waitForFunction(() => !!window.demo);
    });
    test.afterEach(() => expect(errors).toEqual([]));
    test("updates a focused icon button's accessible name without a render pass", async ({
      page,
    }) => {
      await boot(page);
      await page.evaluate(async (source) => {
        const { CanvasButton } = (await import(
          source
        )) as typeof import("@simpludify/web");
        const f = window.canvasProbe;
        f.root.root.clear();
        f.root.root.add(
          CanvasButton({ text: "→", accessibleName: "Move right" }, () => {}, {
            width: 110,
            height: 44,
          }),
        );
        f.step();
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      const icon = page.getByRole("button", {
        name: "Move right",
        exact: true,
      });
      await expect(icon).toHaveText("→");
      await icon.focus();
      await page.evaluate(() =>
        window.canvasProbe.root.root.children[0]?.setAccessibleName(
          "Move east",
        ),
      );
      await expect(
        page.getByRole("button", { name: "Move east", exact: true }),
      ).toBeFocused();
      await page.evaluate(() => {
        const f = window.canvasProbe;
        const button = f.root.root.children[0];
        button?.setText("Next");
        f.step();
        button?.setAccessibleName();
      });
      const fallback = page.getByRole("button", { name: "Next", exact: true });
      await expect(fallback).toBeFocused();
      await expect(fallback).not.toHaveAttribute("aria-label", /.*/);
    });
    test("patches a single fixed-size control and a scrolled branch without visiting siblings", async ({
      page,
    }) => {
      await boot(page);
      const result = await page.evaluate(async (url) => {
        const { CanvasButton, CanvasScroll, CanvasLabel } = (await import(
          url
        )) as typeof import("@simpludify/web");
        const f = window.canvasProbe;
        const child = CanvasButton("old", () => {}, {
          background: 0x880000,
          width: 150,
          height: 52,
          shrink: 0,
        });
        const list = CanvasScroll(
          [child, CanvasLabel("more", { height: 200, shrink: 0 })],
          { width: 170, height: 90, shrink: 0 },
        );
        f.root.root.clear();
        f.root.root.add(
          list,
          ...Array.from({ length: 100 }, (_, i) =>
            CanvasLabel(`extra ${i}`, { height: 16, width: 140, shrink: 0 }),
          ),
        );
        f.step();
        const initial = f.renderer.canvasDiagnostics,
          layouts = f.root.diagnostics.layouts;
        const oldButton = f.game.element.querySelector(
          ".s-canvas-accessibility button",
        );
        child.setText("new");
        child.setStyle({ background: 0x006600 });
        f.step();
        const pixel = f.pixel(child.bounds.x + 5, child.bounds.y + 6);
        const changed = f.renderer.canvasDiagnostics;
        list.scrollTo(0, 0);
        f.step();
        const afterCommand = f.renderer.canvasDiagnostics;
        f.root.focus(child);
        f.step();
        const focused = f.renderer.canvasDiagnostics;
        const active =
          !!oldButton &&
          document.activeElement === oldButton &&
          oldButton.textContent === "new";
        list.scrollBy(0, 12);
        const before = f.root.diagnostics;
        f.step();
        const scrolled = f.renderer.canvasDiagnostics;
        const out = {
          pixel,
          active,
          total: initial.nodes,
          layout: f.root.diagnostics.layouts - layouts,
          full: scrolled.fullSyncs - initial.fullSyncs,
          edit: changed.syncVisits - initial.syncVisits,
          noop: afterCommand.syncVisits - changed.syncVisits,
          focus: focused.syncVisits - afterCommand.syncVisits,
          scroll: scrolled.syncVisits - focused.syncVisits,
          projected:
            f.root.diagnostics.projectionVisits - before.projectionVisits,
          errors: f.errors,
        };
        f.game.dispose();
        return out;
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      expect(result).toEqual({
        pixel: [0, 102, 0],
        active: true,
        total: 104,
        layout: 0,
        full: 0,
        edit: 1,
        noop: 0,
        focus: 1,
        scroll: 3,
        projected: 3,
        errors: [],
      });
    });
    test("mounts only virtual rows, traverses a window boundary and routes the last real row", async ({
      page,
    }) => {
      await boot(page);
      const initial = await page.evaluate(async (url) => {
        const { CanvasVirtualList, CanvasButton } = (await import(
          url
        )) as typeof import("@simpludify/web");
        const f = window.canvasProbe;
        const list = CanvasVirtualList(
          {
            count: 1000000,
            rowHeight: 40,
            overscan: 0,
            createRow: (i) =>
              CanvasButton(
                `Record ${i}`,
                () => {
                  f.uiEvents.push(`record=${i}`);
                },
                { padding: 0, background: i === 999999 ? 0x006600 : 0x880000 },
              ),
          },
          { width: 200, height: 80 },
        );
        f.root.root.clear();
        f.root.root.add(list);
        f.step();
        const first = list.getRow(0);
        if (!first) throw Error("Missing initial row");
        f.root.focus(first);
        f.step();
        return f.renderer.canvasDiagnostics;
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      expect(initial.buttons).toBe(2);
      const button = (i: number) =>
        page.getByRole("button", { name: `Record ${i}`, exact: true });
      await expect(button(0)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(button(1)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(button(2)).toBeFocused();
      await expect(button(0)).toHaveCount(0);
      await page.keyboard.press("Shift+Tab");
      await expect(button(1)).toBeFocused();
      const end = await page.evaluate(() => {
        const f = window.canvasProbe;
        const list = f.root.root.children[0];
        if (!list) throw Error("Missing list");
        list.scrollTo(0, list.maxScrollY);
        f.step();
        const x = list.bounds.x + 10,
          y = list.bounds.y + 60;
        const canvas = f.game.element.querySelector("canvas");
        if (!canvas) throw Error("No canvas");
        const rect = canvas.getBoundingClientRect();
        return {
          pixel: f.pixel(x, y),
          x: x + rect.left,
          y: y + rect.top,
          hit: f.root.hitTest(x, y)?.text,
          counts: f.renderer.canvasDiagnostics,
        };
      });
      expect(end.hit).toBe("Record 999999");
      expect(end.pixel).toEqual([0, 102, 0]);
      expect(end.counts.buttons).toBe(2);
      expect(end.counts.textMetrics).toBe(2);
      await expect(page.locator(".s-canvas-accessibility button")).toHaveCount(
        2,
      );
      await page.mouse.click(end.x, end.y);
      expect(await page.evaluate(() => window.canvasProbe.uiEvents)).toContain(
        "record=999999",
      );
      const closed = await page.evaluate(async () => {
        const f = window.canvasProbe;
        const closing = f.game.disposeAsync();
        const removed = !f.game.element.isConnected;
        await Promise.all([closing, f.game.disposeAsync()]);
        return {
          removed,
          errors: f.errors,
          buttons: f.renderer.canvasDiagnostics.buttons,
        };
      });
      expect(closed).toEqual({ removed: true, errors: [], buttons: 0 });
    });
    test("culls fully clipped draws while preserving semantic text and focus reveal", async ({
      page,
    }) => {
      await boot(page);
      const initial = await page.evaluate(async (url) => {
        const { CanvasScroll, CanvasColumn, CanvasLabel, CanvasButton } =
          await import(url);
        const f = window.canvasProbe;
        f.root.root.clear();
        f.root.root.add(
          CanvasScroll(
            Array.from({ length: 20 }, (_, i) =>
              CanvasColumn(
                [CanvasLabel(`Help ${i}`), CanvasButton(`Item ${i}`, () => {})],
                { height: 90, shrink: 0 },
              ),
            ),
            { height: 100, width: 240 },
          ),
        );
        f.step();
        return f.renderer.canvasDiagnostics;
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      expect(initial.visibleNodes).toBeLessThan(10);
      expect(initial.nodes).toBeGreaterThan(50);
      await expect(
        page.locator(".s-canvas-label").filter({ hasText: /^Help 19$/ }),
      ).toHaveCount(1);
      await page.evaluate(() => {
        const f = window.canvasProbe;
        const button = f.root.root.children[0]?.children.at(-1)?.children[1];
        if (!button) throw new Error("Missing the final scroll item button");
        f.root.focus(button);
        f.step();
      });
      await expect(
        page.getByRole("button", { name: "Item 19", exact: true }),
      ).toBeFocused();
      expect(
        await page.evaluate(
          () => window.canvasProbe.renderer.canvasDiagnostics.visibleNodes,
        ),
      ).toBeLessThan(10);
    });
    test("scroll-screen caching survives repeated reuse and returns its texture lease", async ({
      page,
    }) => {
      await boot(page);
      const result = await page.evaluate(async (url) => {
        const { CanvasScroll, CanvasButton } = await import(url);
        const f = window.canvasProbe;
        const button = CanvasButton("Cached", () => {}, {
          width: 120,
          height: 50,
          background: 0x880000,
        });
        f.root.root.clear();
        const scroll = CanvasScroll([button], { height: 70, width: 200 });
        f.root.root.add(scroll);
        f.step();
        const first = f.pixel(button.bounds.x + 8, button.bounds.y + 8);
        const presentations = (
          f.renderer as unknown as {
            canvasPresentations: Set<{
              display: {
                isCachedAsTexture: boolean;
                renderGroup?: {
                  texture?: {
                    source: { _gpuData: Record<string, unknown> };
                  };
                };
              };
            }>;
          }
        ).canvasPresentations;
        const [mounted] = presentations;
        if (!mounted) throw new Error("Missing Canvas presentation");
        const { display } = mounted;
        const initialCache = display.isCachedAsTexture;
        button.setStyle({ background: 0x008800 });
        f.step();
        const second = f.pixel(button.bounds.x + 8, button.bounds.y + 8);
        const updatedCache = display.isCachedAsTexture;
        f.root.scale = 1.25;
        f.step();
        const scaled = f.pixel(
          (button.bounds.x + 8) * f.root.scale,
          (button.bounds.y + 8) * f.root.scale,
        );
        const recycled: number[][] = [];
        for (let i = 0; i < 3; i++) {
          scroll.visible = false;
          f.step();
          scroll.visible = true;
          f.step();
          recycled.push(
            f.pixel(
              (button.bounds.x + 8) * f.root.scale,
              (button.bounds.y + 8) * f.root.scale,
            ),
          );
        }
        const source = display.renderGroup?.texture?.source;
        await f.game.changeScene("empty");
        const returned = !display.renderGroup?.texture;
        f.game.dispose();
        const remainingGPU = source
          ? Object.values(source._gpuData).filter(Boolean).length
          : 0;
        return {
          first,
          second,
          initialCache,
          updatedCache,
          scaled,
          hadTarget: !!source,
          returned,
          remainingGPU,
          recycled,
        };
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      expect(result.first).toEqual([136, 0, 0]);
      expect(result.second).toEqual([0, 136, 0]);
      expect(result.scaled).toEqual([0, 136, 0]);
      expect(result.initialCache).toBe(!fallback);
      expect(result.updatedCache).toBe(!fallback);
      expect(result.hadTarget).toBe(!fallback);
      expect(result.recycled).toEqual([
        [0, 136, 0],
        [0, 136, 0],
        [0, 136, 0],
      ]);
      expect(result.returned).toBe(true);
      expect(result.remainingGPU).toBe(0);
    });
    test("wraps mixed text within min/max buttons and keeps paint, native focus and pointer boxes synchronized", async ({
      page,
    }) => {
      await page.evaluate(async (url) => {
        window.canvasProbe = await (await import(url)).canvasFixture(true);
      }, url);
      const inspect = () =>
        page.evaluate(() => {
          const f = window.canvasProbe;
          f.game.setViewport();
          return {
            button: f.click.bounds,
            label: f.label.bounds,
            hold: f.hold.bounds,
            text: f.textBox(f.click),
            labelText: f.textBox(f.label),
            layouts: f.root.diagnostics.layouts,
          };
        });
      const before = await inspect();
      expect(before.button.width).toBe(240);
      expect(before.text.text).toContain("\n");
      expect(before.text.width).toBeLessThanOrEqual(
        before.button.width - 24 + 0.1,
      );
      expect(before.text.height).toBeLessThanOrEqual(
        before.button.height - 24 + 0.1,
      );
      expect(before.labelText.text).toContain("\n明示的な改行");
      expect(before.hold.y).toBe(before.button.y + before.button.height + 12);
      await page.mouse.click(
        ...(await center(page, "click").then((p) => [p.x, p.y] as const)),
      );
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(1);
      await page.setViewportSize({ width: 240, height: 700 });
      await expect
        .poll(async () => (await inspect()).button.width)
        .toBeLessThan(240);
      const resized = await inspect();
      expect(resized.text.width).toBeLessThanOrEqual(
        resized.button.width - 24 + 0.1,
      );
      expect(resized.button.height).toBeGreaterThanOrEqual(
        before.button.height,
      );
      const native = await page
        .getByRole("button", { name: /Continue 日本語/ })
        .boundingBox();
      expect(native?.width).toBeCloseTo(resized.button.width, 1);
      expect(native?.height).toBeCloseTo(resized.button.height, 1);
      await page.mouse.click(
        ...(await center(page, "click").then((p) => [p.x, p.y] as const)),
      );
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(2);
      await page.evaluate(() => {
        const f = window.canvasProbe;
        f.click.setText(
          "変更後 New text with a long URL https://example.com/abcdefghijklmnopqrstuvwxyz",
        );
        f.click.setStyle({ fontFamily: "serif", fontSize: 24, maxWidth: 180 });
        f.game.setViewport();
      });
      const changed = await inspect();
      expect(changed.text.fontSize).toBe(24);
      expect(changed.text.fontFamily).toBe("serif");
      expect(changed.text.width).toBeLessThanOrEqual(
        changed.button.width - 24 + 0.1,
      );
      expect(changed.text.height).toBeLessThanOrEqual(
        changed.button.height - 24 + 0.1,
      );
      const idle = await inspect();
      expect(idle.layouts).toBe(changed.layouts);
      await page.getByRole("button", { name: /変更後 New text/ }).focus();
      await page.keyboard.press("Enter");
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(3);
      await page.evaluate(() => window.canvasProbe.game.dispose());
    });
    test("draws real UI pixels, text and focus at DPR2, remains independent of Camera and skips idle layouts", async ({
      page,
    }) => {
      await boot(page);
      expect(await page.evaluate(() => window.canvasProbe.rendererType)).toBe(
        fallback ? 4 : 1,
      );
      const r = await page.evaluate(() => {
        const f = window.canvasProbe,
          b = f.hold.bounds;
        const green = f.pixel(b.x + 4, b.y + 4),
          before = { ...f.root.diagnostics },
          syncs = f.renderer.canvasDiagnostics.syncs;
        for (let i = 0; i < 3; i++) f.step();
        const idle = { ...f.root.diagnostics },
          afterSync = f.renderer.canvasDiagnostics.syncs;
        f.game.camera.x = 400;
        f.game.camera.zoom = 2;
        f.game.setViewport();
        const camera = f.pixel(b.x + 4, b.y + 4);
        return {
          green,
          camera,
          before,
          idle,
          syncs,
          afterSync,
          buttons: f.renderer.canvasDiagnostics.buttons,
        };
      });
      expect(r.green).toEqual([0, 102, 0]);
      expect(r.camera).toEqual(r.green);
      expect(r.idle.layouts).toBe(r.before.layouts);
      expect(r.afterSync).toBe(r.syncs);
      expect(r.buttons).toBe(2);
      const c = await center(page, "click");
      await page.mouse.click(c.x, c.y);
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(1);
      expect(await page.evaluate(() => window.canvasProbe.label.text)).toBe(
        "Count 1",
      );
    });
    test("locks gestures from UI/world through drag and capture, cancels on disable and blur", async ({
      page,
    }) => {
      await boot(page);
      const p = await center(page, "hold");
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      expect(
        await page.evaluate(() =>
          window.canvasProbe.game.element.hasPointerCapture(1),
        ),
      ).toBe(true);
      await page.mouse.move(-20, -20);
      await page.evaluate(() => window.canvasProbe.step());
      expect(
        await page.evaluate(() =>
          window.canvasProbe.controls.value(window.canvasProbe.A.Move),
        ),
      ).toEqual({ x: 1, y: 0 });
      await page.mouse.up();
      await page.evaluate(() => window.canvasProbe.step());
      expect(await page.evaluate(() => window.canvasProbe.worldEvents)).toEqual(
        [],
      );
      expect(await page.evaluate(() => window.canvasProbe.holdEvents)).toEqual([
        true,
        false,
      ]);
      const world = await page.evaluate(() => {
        const c = window.canvasProbe.game.view.clip;
        return { x: c.x + c.width * 0.75, y: c.y + c.height * 0.5 };
      });
      await page.mouse.move(world.x, world.y);
      await page.mouse.down();
      await page.mouse.move(p.x, p.y);
      await page.mouse.up();
      expect(
        (await page.evaluate(() => window.canvasProbe.worldEvents)).some((e) =>
          e.startsWith("down"),
        ),
      ).toBe(true);
      expect(await page.evaluate(() => window.canvasProbe.holdEvents)).toEqual([
        true,
        false,
      ]);
      await page.mouse.down();
      await page.evaluate(() => {
        window.canvasProbe.hold.enabled = false;
        window.canvasProbe.step();
      });
      await page.mouse.up();
      expect(
        await page.evaluate(
          () => window.canvasProbe.game.pointerDiagnostics.captures,
        ),
      ).toBe(0);
      await page.evaluate(() => {
        window.canvasProbe.hold.enabled = true;
        window.canvasProbe.step();
      });
      await page.mouse.down();
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await page.mouse.up();
      expect(await page.evaluate(() => window.canvasProbe.holdEvents)).toEqual([
        true,
        false,
        true,
        false,
        true,
        false,
      ]);
    });
    test("supports CDP simultaneous touches and keyboard Action composition", async ({
      page,
    }) => {
      await boot(page);
      const p = await center(page, "hold"),
        client = await page.context().newCDPSession(page);
      const captures = () =>
        page.evaluate(
          () => window.canvasProbe.game.pointerDiagnostics.captures,
        );
      await client.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: p.x - 8, y: p.y, id: 1 },
          { x: p.x + 8, y: p.y, id: 2 },
        ],
      });
      // A CDP response can arrive before the page handles the pointer events.
      await expect.poll(captures).toBe(2);
      await page.evaluate(() => window.canvasProbe.step());
      expect(await page.evaluate(() => window.canvasProbe.holdEvents)).toEqual([
        true,
      ]);
      await client.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [{ x: p.x + 8, y: p.y, id: 2 }],
      });
      await expect.poll(captures).toBe(1);
      expect(await page.evaluate(() => window.canvasProbe.holdEvents)).toEqual([
        true,
      ]);
      await cancelTouches(page, client, 1);
      await expect.poll(captures).toBe(0);
      expect(await page.evaluate(() => window.canvasProbe.holdEvents)).toEqual([
        true,
        false,
      ]);
      await client.detach();
      await page.mouse.click(320, 230);
      await page.keyboard.down("a");
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      // Canvas pointers retain game focus; keyboard and touch/mouse contributions compose.
      await page.evaluate(() => window.canvasProbe.step());
      expect(
        await page.evaluate(
          () => window.canvasProbe.controls.value(window.canvasProbe.A.Move).x,
        ),
      ).toBe(0);
      await page.keyboard.up("a");
      await page.evaluate(() => window.canvasProbe.step());
      expect(
        await page.evaluate(
          () => window.canvasProbe.controls.value(window.canvasProbe.A.Move).x,
        ),
      ).toBe(1);
      await page.mouse.up();
      await page.evaluate(() => window.canvasProbe.step());
      expect(
        await page.evaluate(
          () => window.canvasProbe.controls.value(window.canvasProbe.A.Move).x,
        ),
      ).toBe(0);
    });
    test("Tab focus, Enter/Space, disabled/hidden state and Scene cleanup stay synchronized", async ({
      page,
    }) => {
      await boot(page);
      await page.locator(".simpludify").focus();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("button", { name: "Move right", exact: true }),
      ).toBeFocused();
      await page.keyboard.down("Space");
      await page.evaluate(() => window.canvasProbe.step());
      expect(await page.evaluate(() => window.canvasProbe.hold.held)).toBe(
        true,
      );
      await page.keyboard.up("Space");
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("button", { name: "Count", exact: true }),
      ).toBeFocused();
      await page.keyboard.press("Enter");
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(1);
      await page.keyboard.down("Space");
      await page.evaluate(() => {
        window.canvasProbe.click.enabled = false;
        window.canvasProbe.click.enabled = true;
      });
      await page.keyboard.up("Space");
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(1);
      await page.evaluate(() => {
        window.canvasProbe.click.visible = false;
        window.canvasProbe.step();
      });
      await expect(
        page.getByRole("button", { name: "Count", exact: true }),
      ).toHaveCount(0);
      const r = await page.evaluate(async () => {
        const f = window.canvasProbe,
          old = f.root,
          controls = f.controls;
        await f.game.changeScene("empty");
        const left = {
          disposed: old.disposed,
          sources: controls.sourceCount,
          held: f.game.pointerDiagnostics.heldNodes,
          captures: f.game.pointerDiagnostics.captures,
        };
        await f.game.changeScene("first");
        f.game.dispose();
        return {
          left,
          visuals: f.renderer.canvasDiagnostics,
          mirrors: document.querySelectorAll(".s-canvas-accessibility").length,
          input: f.game.engine.input.sourceCount,
        };
      });
      expect(r.left).toEqual({
        disposed: true,
        sources: 0,
        held: 0,
        captures: 0,
      });
      expect(r.visuals.nodes).toBe(0);
      expect(r.visuals.presentations).toBe(0);
      expect(r.mirrors).toBe(0);
      expect(r.input).toBe(0);
    });
    test("resizes, applies UI scale, clips hits and cleans staged/failing preparation", async ({
      page,
    }) => {
      await boot(page);
      const scaled = await page.evaluate(() => {
        const f = window.canvasProbe;
        f.root.scale = 1.5;
        f.step();
        return f.center(f.click);
      });
      await page.mouse.click(scaled.x, scaled.y);
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(1);
      const r = await page.evaluate(async () => {
        const f = window.canvasProbe;
        f.root.scale = 1.5;
        f.game.setViewport();
        const c = f.center(f.click),
          pixel = f.pixel(f.hold.bounds.x * 1.5 + 4, f.hold.bounds.y * 1.5 + 4);
        const before = f.root.diagnostics.layouts;
        f.game.element.style.height = "500px";
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        let failure = "";
        try {
          await f.game.changeScene("broken");
        } catch (e) {
          failure = String(e);
        }
        const failed = f.failed?.disposed;
        const navigation = f.game.changeScene("slow");
        await new Promise((r) => setTimeout(r, 0));
        const stagedButtons = document.querySelectorAll(
          ".s-canvas-accessibility button",
        ).length;
        f.game.dispose();
        let disposed = "";
        try {
          await navigation;
        } catch (e) {
          disposed = String(e);
        }
        f.finishSlow();
        return {
          c,
          pixel,
          before,
          after: f.root.diagnostics.layouts,
          failure,
          failed,
          stagedButtons,
          stagedDisposed: f.staged?.disposed,
          disposed,
        };
      });
      expect(r.pixel).toEqual([0, 102, 0]);
      expect(r.after).toBeGreaterThan(r.before);
      expect(r.failure).toContain("expected setup failure");
      expect(r.failed).toBe(true);
      expect(r.stagedButtons).toBe(2);
      expect(r.stagedDisposed).toBe(true);
      expect(r.disposed).toContain("disposed");
    });
    test("matches nested clips and later-sibling paint priority to real hit tests", async ({
      page,
    }) => {
      await boot(page);
      const r = await page.evaluate(
        async (url) => (await import(url)).clippingAndPaint(window.canvasProbe),
        url,
      );
      expect(r.inside).toEqual([0, 0, 255]);
      expect(r.outside).toEqual([0, 0, 0]);
      expect(r.clipInside).toBe(true);
      expect(r.clipOutside).toBe(false);
      expect(r.front).toEqual([0, 170, 0]);
      expect(r.frontHit).toBe(true);
    });
    test("releases held Scene gestures and ignores their remaining motion in the replacement Scene", async ({
      page,
    }) => {
      await boot(page);
      const p = await center(page, "hold");
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      const r = await page.evaluate(async () => {
        const f = window.canvasProbe,
          old = f.root;
        await f.game.changeScene("empty");
        return {
          disposed: old.disposed,
          holds: f.holdEvents,
          d: f.game.pointerDiagnostics,
        };
      });
      expect(r.disposed).toBe(true);
      expect(r.holds).toEqual([true, false]);
      expect(r.d.captures).toBe(0);
      expect(r.d.suppressedPointers).toBe(1);
      await page.mouse.move(320, 400);
      await page.mouse.up();
      expect(
        await page.evaluate(
          () => window.canvasProbe.game.pointerDiagnostics.suppressedPointers,
        ),
      ).toBe(0);
    });
    test("draws keyboard focus, preserves DOM overlay priority and reports callback errors through Game", async ({
      page,
    }) => {
      await boot(page);
      await page
        .getByRole("button", { name: "Move right", exact: true })
        .focus();
      const ring = await page.evaluate(() => {
        const f = window.canvasProbe,
          b = f.hold.bounds;
        f.step();
        return f.pixel(b.x + 3, b.y + b.height / 2);
      });
      expect(ring).toEqual([255, 211, 107]);
      const p = await center(page, "click");
      await page.evaluate((p) => {
        const f = window.canvasProbe,
          b = document.createElement("button");
        b.textContent = "Native overlay";
        b.style.cssText = `position:absolute;z-index:5;left:${p.x - 30}px;top:${p.y - 15}px;width:100px;height:40px`;
        b.onclick = () => {
          f.label.setText("Native clicked");
        };
        f.game.element.append(b);
        f.game.engine.scene.onDispose(() => b.remove());
      }, p);
      const hover = await center(page, "hold");
      await page.mouse.move(hover.x, hover.y);
      expect(await page.evaluate(() => window.canvasProbe.hold.hovered)).toBe(
        true,
      );
      await page.mouse.move(p.x, p.y);
      expect(await page.evaluate(() => window.canvasProbe.hold.hovered)).toBe(
        false,
      );
      await page.mouse.click(p.x, p.y);
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(0);
      expect(await page.evaluate(() => window.canvasProbe.label.text)).toBe(
        "Native clicked",
      );
      const q = await page.evaluate(
        async (url) => (await import(url)).throwingHold(window.canvasProbe),
        url,
      );
      await page.mouse.move(q.x, q.y);
      await page.mouse.down();
      await page.mouse.up();
      expect(
        await page.evaluate(() =>
          window.canvasProbe.errors.some((e) => e.includes("Pointer")),
        ),
      ).toBe(true);
      expect(
        await page.evaluate(
          () => window.canvasProbe.game.pointerDiagnostics.captures,
        ),
      ).toBe(0);
    });
    test("destroys private Pixi Graphics contexts and Text styles across repeated Scene cycles", async ({
      page,
    }) => {
      await boot(page);
      const r = await page.evaluate(
        async (url) =>
          (await import(url)).ownedResourceCycle(window.canvasProbe),
        url,
      );
      expect(r.active.texts).toBe(3);
      expect(r.empty.texts).toBe(1);
      expect(r.empty.textures).toBe(1);
      expect(r.empty.textSlots).toBe(1);
      expect(r.empty.textureSlots).toBe(1);
      expect(r.empty.graphics).toBeLessThanOrEqual(2);
      // WebGL also owns the current world clip; Canvas2D has just the Return background.
      expect(r.empty.graphicsObjects).toBeLessThanOrEqual(2);
      // A destroyed world clip must leave no empty registry entries behind.
      expect(r.empty.graphicsObjectSlots).toBe(r.empty.graphicsObjects);
      expect(r.empty.graphicsSlots).toBe(r.empty.graphics);
      expect(r.counts.nodes).toBe(0);
      expect(r.counts.presentations).toBe(0);
    });
    test("flushes layout before release so a moved target cannot receive a stale click", async ({
      page,
    }) => {
      await boot(page);
      const p = await center(page, "click");
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      await page.evaluate(() =>
        window.canvasProbe.root.root.setStyle({ padding: 80 }),
      );
      await page.mouse.up();
      expect(await page.evaluate(() => window.canvasProbe.clicks)).toBe(0);
    });
    test("keeps native Tab order in sync after adding controls to an earlier nested panel", async ({
      page,
    }) => {
      await boot(page);
      await page.evaluate(
        async (url) => (await import(url)).addLast(window.canvasProbe),
        url,
      );
      await page.getByRole("button", { name: "Last", exact: true }).focus();
      await page.evaluate(
        async (url) => (await import(url)).addBetween(window.canvasProbe),
        url,
      );
      await expect(
        page.getByRole("button", { name: "Last", exact: true }),
      ).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(
        page.getByRole("button", { name: "Between", exact: true }),
      ).toBeFocused();
    });
    test("drops unused text keys after live HUD changes and DPR changes", async ({
      page,
    }) => {
      await boot(page);
      const r = await page.evaluate(
        async (url) =>
          (await import(url)).changingTextAndDpr(window.canvasProbe),
        url,
      );
      expect(r.texts).toBe(3);
      expect(r.textSlots).toBe(3);
      expect(r.textures).toBe(3);
      expect(r.textureSlots).toBe(3);
    });
    test("actual integrated Canvas trail starts, moves into collision, pauses and recreates Scenes", async ({
      page,
    }) => {
      // Multiple native scene/input operations plus SwiftShader cleanup exceed 30s on CI.
      // The movement predicate retains its independent 20s deadline.
      test.setTimeout(60_000);
      await page.evaluate(async (sample) => {
        window.demo.dispose();
        document.body.replaceChildren();
        await import(sample);
      }, sample);
      const click = async (name: string) => {
        const p = await page.evaluate((name) => {
          const b = window.canvasDemo.buttons[name]?.bounds;
          if (!b) throw Error("Missing sample button");
          return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        }, name);
        await page.mouse.click(p.x, p.y);
      };
      await click("Start");
      await page.waitForFunction(
        () => window.canvasDemo.game.engine.scene.id === "field",
      );
      await page.mouse.click(340, 350);
      await page.keyboard.down("d");
      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                (
                  window.canvasDemo.game.engine.scene.find("explorer") as
                    | CharacterActor
                    | undefined
                )?.x,
            ),
          { timeout: 20000 },
        )
        .toBe(434);
      await page.keyboard.up("d");
      await click("Pause");
      expect(await page.evaluate(() => window.canvasDemo.game.paused)).toBe(
        true,
      );
      await click("Pause");
      expect(await page.evaluate(() => window.canvasDemo.game.paused)).toBe(
        false,
      );
      await click("Menu");
      await page.waitForFunction(
        () => window.canvasDemo.game.engine.scene.id === "title",
      );
      await click("Start");
      await page.waitForFunction(
        () => window.canvasDemo.game.engine.scene.id === "field",
      );
      expect(
        await page.evaluate(
          () =>
            (
              window.canvasDemo.game.engine.scene.find("explorer") as
                | CharacterActor
                | undefined
            )?.x,
        ),
      ).toBe(250);
    });
  });
