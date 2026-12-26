import { expect, test } from "@playwright/test";

const fixture = `/@fs/${process.cwd()}/tests/browser/canvas-native-fixture.ts`;
for (const fallback of [false, true])
  test.describe(`Canvas native inputs ${fallback ? "Canvas2D" : "WebGL"}`, () => {
    test.beforeEach(async ({ page }, info) => {
      if (!fallback) info.setTimeout(60_000);
      if (fallback)
        await page.addInitScript(() => {
          Object.defineProperty(navigator, "gpu", { get: () => undefined });
          for (const proto of [
            HTMLCanvasElement.prototype,
            typeof OffscreenCanvas === "undefined"
              ? undefined
              : OffscreenCanvas.prototype,
          ]) {
            if (!proto) continue;
            const get = proto.getContext;
            proto.getContext = function (
              this: HTMLCanvasElement | OffscreenCanvas,
              kind: string,
              ...args: unknown[]
            ) {
              return kind.includes("webgl")
                ? null
                : Reflect.apply(get, this, [kind, ...args]);
            } as typeof proto.getContext;
          }
        });
      await page.goto("/");
      await page.waitForFunction(() => !!window.demo);
      await page.evaluate(async (url) => {
        window.nativeProbe = await (await import(url)).nativeFixture();
      }, fixture);
      expect(await page.evaluate(() => window.nativeProbe.rendererType)).toBe(
        fallback ? "CANVAS" : "WEBGL",
      );
    });
    test.afterEach(async ({ page }) => {
      expect(await page.evaluate(() => window.nativeProbe.errors)).toEqual([]);
    });
    test("ignores wheel input and cancels held pointers when the host collapses", async ({
      page,
    }) => {
      const result = await page.evaluate(async (url) => {
        const { CanvasHoldButton, CanvasTextInput } = (await import(
          url
        )) as typeof import("@simpludify/web");
        const f = window.nativeProbe;
        const { game } = f;
        const holds: boolean[] = [];
        const hold = CanvasHoldButton("Hold", (value) => {
          holds.push(value);
        });
        f.screen.root.clear();
        f.screen.root.add(hold, CanvasTextInput({ label: "Editor" }));
        f.tick();
        const native = game.element.querySelector("input.s-canvas-native");
        if (!native) throw new Error("Missing native input");
        const { x, y } = f.center(hold);
        const pointer = (type: "pointerdown" | "pointerup") =>
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId: 42,
            pointerType: "touch",
            button: 0,
            buttons: type === "pointerdown" ? 1 : 0,
            clientX: x,
            clientY: y,
          });
        game.element.dispatchEvent(pointer("pointerdown"));
        const before = game.pointerDiagnostics.captures;
        game.element.style.width = "0px";
        const wheel = () =>
          new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            deltaY: 100,
          });
        const wheels = [
          native.dispatchEvent(wheel()),
          game.element.dispatchEvent(wheel()),
        ];
        game.element.dispatchEvent(pointer("pointerup"));
        return {
          before,
          after: game.pointerDiagnostics.captures,
          holds,
          wheels,
        };
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      expect(result).toEqual({
        before: 1,
        after: 0,
        holds: [true, false],
        wheels: [true, true],
      });
    });
    test("label semantics follow text, tree order and lifetime without interrupting editing", async ({
      page,
    }) => {
      const mirror = page.locator(".s-canvas-accessibility");
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.screen.status.setText("入力を確認してください");
        f.focus(f.screen.playerName);
      });
      await expect(
        mirror
          .locator(".s-canvas-label")
          .filter({ hasText: "入力を確認してください" }),
      ).toHaveCount(1);
      const input = page.getByRole("textbox", {
        name: "プレイヤー名 / Player name",
        exact: true,
      });
      await input.fill("日本語の計画");
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.screen.status.setText("計画を編集中");
        f.screen.root.move(f.screen.status, 0);
        f.tick();
      });
      await expect(input).toBeFocused();
      await expect(input).toHaveValue("日本語の計画");
      await expect(mirror.locator(":scope > *").first()).toHaveText(
        "計画を編集中",
      );
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.screen.status.visible = false;
        f.tick();
      });
      await expect(
        mirror.locator(".s-canvas-label").filter({ hasText: "計画を編集中" }),
      ).toHaveCount(0);
      await page.evaluate(async () => {
        await window.nativeProbe.game.changeScene("empty");
      });
      await expect(mirror).toHaveCount(0);
    });
    test("label headings and stable atomic live regions preserve document semantics", async ({
      page,
    }) => {
      await page.evaluate(async (url) => {
        const { CanvasLabel } = await import(url);
        const f = window.nativeProbe;
        f.screen.scroll.add(
          CanvasLabel({ text: "Plan instructions", role: "heading", level: 2 }),
          CanvasLabel({ text: "Ready to run", role: "status" }),
          CanvasLabel({ text: "", role: "alert" }),
        );
        f.tick();
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      await expect(
        page.getByRole("heading", { name: "Plan instructions", level: 2 }),
      ).toHaveCount(1);
      const status = page.getByRole("status"),
        alert = page.getByRole("alert");
      await expect(status).toHaveAttribute("aria-live", "polite");
      await expect(alert).toHaveAttribute("aria-live", "assertive");
      await expect(alert).toHaveAttribute("aria-atomic", "true");
      await page.evaluate(() => {
        const f = window.nativeProbe,
          children = f.screen.scroll.children;
        children[children.length - 2]?.setText("Paused");
        children[children.length - 1]?.setText("Enter a whole number");
        f.tick();
      });
      await expect(status).toHaveText("Paused");
      await expect(alert).toHaveText("Enter a whole number");
      await page.evaluate(async () => {
        await window.nativeProbe.game.changeScene("empty");
      });
      await expect(status).toHaveCount(0);
      await expect(alert).toHaveCount(0);
    });
    test("a newly visible editor can receive focus before the next presentation frame", async ({
      page,
    }) => {
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.screen.playerName.visible = false;
        f.tick();
        f.screen.playerName.visible = true;
        f.ui.focus(f.screen.playerName);
        f.tick();
      });
      await expect(
        page.getByRole("textbox", {
          name: "プレイヤー名 / Player name",
          exact: true,
        }),
      ).toBeFocused();
    });
    test("Scene disposal releases a hovered and focused Canvas button without stale UI errors", async ({
      page,
    }) => {
      const point = await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.apply);
        return f.center(f.screen.apply);
      });
      await page.mouse.move(point.x, point.y);
      await page.evaluate(async () => {
        await window.nativeProbe.game.changeScene("empty");
      });
      await expect(page.locator(".s-canvas-accessibility")).toHaveCount(0);
    });
    test("numeric text keyboard hints retain raw text for application validation", async ({
      page,
    }) => {
      await page.evaluate(async (url) => {
        const { CanvasTextInput } = await import(url);
        const f = window.nativeProbe;
        const field = CanvasTextInput({
          label: "Grid coordinate",
          value: "001",
          inputMode: "numeric",
        });
        f.screen.scroll.add(field);
        f.ui.focus(field);
        f.tick();
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      const input = page.getByRole("textbox", {
        name: "Grid coordinate",
        exact: true,
      });
      await expect(input).toHaveAttribute("inputmode", "numeric");
      await expect(input).toHaveValue("001");
      await input.fill("-1.5");
      await input.press("Enter");
      await expect(input).toHaveValue("-1.5");
    });
    test("native Select labels, disabled options, keyboard, program replacement and blur", async ({
      page,
    }) => {
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.difficulty);
      });
      const select = page.getByRole("combobox", {
        name: "難易度 / Difficulty",
        exact: true,
      });
      await expect(select).toBeFocused();
      await expect(select).toHaveValue("1");
      expect(await select.locator("option").allTextContents()).toEqual([
        "やさしい / Easy",
        "普通 / Normal",
        "難しい / Hard",
        "準備中 / Locked",
      ]);
      await expect(select.locator("option").last()).toBeDisabled();
      await select.selectOption("2");
      await page.evaluate(() => window.nativeProbe.tick());
      expect(
        await page.evaluate(() => window.nativeProbe.screen.difficulty.value),
      ).toBe("hard");
      await select.press("ArrowUp");
      await page.evaluate(() => window.nativeProbe.tick());
      expect(
        await page.evaluate(() => window.nativeProbe.screen.difficulty.value),
      ).toBe("normal");
      await select.click();
      await page.keyboard.press("Escape");
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.screen.difficulty.value = "easy";
        f.tick();
      });
      await expect(select).toHaveValue("0");
      await select.press("Tab");
      await page.evaluate(() => window.nativeProbe.tick());
      await expect(
        page.getByRole("textbox", {
          name: "プレイヤー名 / Player name",
          exact: true,
        }),
      ).toBeFocused();
    });
    test("native Unicode insertion, caret selection, clipboard, cancellation and accepted values", async ({
      page,
    }) => {
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.playerName);
      });
      const input = page.getByRole("textbox", {
        name: "プレイヤー名 / Player name",
        exact: true,
      });
      await input.fill("日本語😀e\u0301");
      expect(
        await page.evaluate(() => window.nativeProbe.screen.playerName.value),
      ).toBe("Player");
      await input.press("Home");
      await input.press("Shift+End");
      expect(
        await input.evaluate((el) => (el as HTMLInputElement).selectionEnd),
      ).toBe(7);
      await input.press("ControlOrMeta+C");
      await input.press("Backspace");
      await input.press("ControlOrMeta+V");
      await expect(input).toHaveValue("日本語😀e\u0301");
      await input.press("Enter");
      await page.evaluate(() => window.nativeProbe.tick());
      expect(await page.evaluate(() => window.nativeProbe.commits)).toEqual([
        "日本語😀e\u0301",
      ]);
      await input.fill("discard");
      await input.press("Escape");
      await expect(input).toHaveValue("日本語😀e\u0301");
      expect(await page.evaluate(() => window.nativeProbe.cancels.length)).toBe(
        1,
      );
      await input.fill("ABC");
      await input.press("Home");
      await input.press("Delete");
      await input.press("End");
      await input.press("Backspace");
      await input.press("Tab");
      await page.evaluate(() => window.nativeProbe.tick());
      expect(
        await page.evaluate(() => window.nativeProbe.screen.playerName.value),
      ).toBe("B");
      expect(
        await page.evaluate(() =>
          window.nativeProbe.actions.value(window.nativeProbe.Actions.Confirm),
        ),
      ).toBe(false);
    });
    test("synthetic composition protects Enter/Escape and rejects detached generation events", async ({
      page,
    }) => {
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.playerName);
      });
      const input = page.getByRole("textbox", {
        name: "プレイヤー名 / Player name",
        exact: true,
      });
      await input.evaluate((el) => {
        const input = el as HTMLInputElement;
        input.dispatchEvent(
          new CompositionEvent("compositionstart", { bubbles: true }),
        );
        input.value = "にほん";
        input.setSelectionRange(3, 3);
        input.dispatchEvent(
          new InputEvent("input", {
            bubbles: true,
            isComposing: true,
            inputType: "insertCompositionText",
          }),
        );
        input.dispatchEvent(
          new KeyboardEvent("keydown", {
            code: "Enter",
            key: "Enter",
            isComposing: true,
            bubbles: true,
          }),
        );
        input.dispatchEvent(
          new KeyboardEvent("keydown", {
            code: "Escape",
            key: "Escape",
            isComposing: true,
            bubbles: true,
          }),
        );
      });
      expect(
        await page.evaluate(() => ({
          value: window.nativeProbe.screen.playerName.value,
          composing: window.nativeProbe.screen.playerName.draft.composing,
          commits: window.nativeProbe.commits,
        })),
      ).toEqual({ value: "Player", composing: true, commits: [] });
      await input.evaluate((el) => {
        const input = el as HTMLInputElement;
        input.value = "日本";
        input.setSelectionRange(2, 2);
        input.dispatchEvent(
          new CompositionEvent("compositionend", {
            bubbles: true,
            data: "日本",
          }),
        );
        input.dispatchEvent(
          new InputEvent("input", {
            bubbles: true,
            inputType: "insertText",
            data: "日本",
          }),
        );
      });
      await input.press("Enter");
      expect(await page.evaluate(() => window.nativeProbe.commits)).toEqual([
        "日本",
      ]);
      await input.evaluate((el) => {
        const old = el as HTMLInputElement,
          f = window.nativeProbe;
        old.dispatchEvent(
          new CompositionEvent("compositionstart", { bubbles: true }),
        );
        f.screen.playerName.value = "program";
        f.tick();
        old.value = "late";
        old.dispatchEvent(new InputEvent("input", { bubbles: true }));
        old.dispatchEvent(
          new CompositionEvent("compositionend", {
            bubbles: true,
            data: "late",
          }),
        );
      });
      await expect(input).toHaveValue("program");
      expect(
        await page.evaluate(() => window.nativeProbe.screen.playerName.value),
      ).toBe("program");
    });
    test("number drafts, validation, step keys, Slider synchronization and read-only", async ({
      page,
    }) => {
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.volumeNumber);
      });
      const input = page.getByRole("spinbutton", {
        name: "音量（数値） / Volume number",
        exact: true,
      });
      await input.fill("-");
      expect(
        await page.evaluate(() => window.nativeProbe.screen.volumeNumber.value),
      ).toBe(50);
      await input.press("Enter");
      await expect(input).toHaveValue("50");
      await input.fill("23.6");
      await input.press("Enter");
      await page.evaluate(() => window.nativeProbe.tick());
      expect(
        await page.evaluate(() => [
          window.nativeProbe.screen.volume.value,
          window.nativeProbe.screen.volumeNumber.value,
        ]),
      ).toEqual([24, 24]);
      await input.press("ArrowUp");
      await expect(input).toHaveValue("25");
      await input.fill("Infinity");
      await input.press("Enter");
      await expect(input).toHaveValue("25");
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.screen.readOnly.value = true;
        f.tick();
      });
      await expect(input).toHaveAttribute("readonly", "");
      await input.press("ArrowUp");
      await expect(input).toHaveValue("25");
    });
    test("native pointer selection owns its drag, wheel scroll clips it and Scene disposal removes editors", async ({
      page,
    }) => {
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.playerName);
        f.screen.playerName.setMaxLength(200);
        f.tick();
      });
      const input = page.getByRole("textbox", {
        name: "プレイヤー名 / Player name",
        exact: true,
      });
      await input.fill("日本語 ABC 😀 ".repeat(10));
      await input.press("End");
      expect(
        await input.evaluate((el) => (el as HTMLInputElement).scrollLeft),
      ).toBeGreaterThan(0);
      const box = await input.boundingBox();
      if (!box) throw Error("No native input box");
      const before = await page.evaluate(
        () => window.nativeProbe.screen.scroll.scrollY,
      );
      await page.mouse.move(box.x + 20, box.y + 20);
      await page.mouse.down();
      await page.mouse.move(box.x + 100, box.y - 40, { steps: 4 });
      await page.mouse.up();
      expect(
        await page.evaluate(() => window.nativeProbe.screen.scroll.scrollY),
      ).toBe(before);
      await page.mouse.move(box.x + 30, box.y + 20);
      await page.mouse.wheel(0, 800);
      await page.evaluate(() => window.nativeProbe.tick());
      expect(
        await page.evaluate(
          () => window.nativeProbe.game.pointerDiagnostics.controlDrags,
        ),
      ).toBe(0);
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.screen.playerName.dispose();
        f.tick();
      });
      await expect(input).toHaveCount(0);
      await page.evaluate(async () => {
        await window.nativeProbe.game.changeScene("empty");
      });
      await expect(page.locator(".s-canvas-native")).toHaveCount(0);
      expect(
        await page.evaluate(
          () => window.nativeProbe.ui.diagnostics.subscriptions,
        ),
      ).toBe(0);
    });
    test("dynamic options, clipping/scale, composition blur and window interruption revoke ownership", async ({
      page,
    }) => {
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.screen.difficulty.setOptions([
          { label: "Normal updated", value: "normal" },
          { label: "Easy updated", value: "easy" },
        ]);
        f.ui.scale = 1.1;
        f.focus(f.screen.difficulty);
      });
      const select = page.getByRole("combobox", {
        name: "難易度 / Difficulty",
        exact: true,
      });
      await expect(select).toHaveValue("0");
      expect(await select.locator("option").allTextContents()).toEqual([
        "Normal updated",
        "Easy updated",
      ]);
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.playerName);
      });
      const input = page.getByRole("textbox", {
        name: "プレイヤー名 / Player name",
        exact: true,
      });
      const box = await input.boundingBox();
      const width = await page.evaluate(
        () =>
          window.nativeProbe.screen.playerName.bounds.width *
          window.nativeProbe.ui.scale,
      );
      expect(box?.width).toBeCloseTo(width, 0);
      await input.evaluate((el) => {
        const input = el as HTMLInputElement;
        input.dispatchEvent(
          new CompositionEvent("compositionstart", { bubbles: true }),
        );
        input.value = "未確定";
        input.dispatchEvent(
          new InputEvent("input", { bubbles: true, isComposing: true }),
        );
      });
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.volumeNumber);
      });
      expect(
        await page.evaluate(() => window.nativeProbe.screen.playerName.value),
      ).toBe("Player");
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.playerName);
      });
      // A composition interrupted by focus transfer must not poison the next editing session.
      await input.fill("refocused 日本語");
      await input.press("Enter");
      expect(
        await page.evaluate(() => window.nativeProbe.screen.playerName.value),
      ).toBe("refocused 日本語");
      await input.fill("window draft");
      await page.evaluate(() => {
        window.dispatchEvent(new Event("blur"));
        window.nativeProbe.tick();
      });
      expect(
        await page.evaluate(() => [
          window.nativeProbe.screen.playerName.value,
          window.nativeProbe.screen.playerName.editing,
        ]),
      ).toEqual(["refocused 日本語", false]);
      await page.evaluate(() => {
        const f = window.nativeProbe;
        f.focus(f.screen.playerName);
        f.screen.scroll.enabled = false;
        f.tick();
      });
      await expect(input).toBeDisabled();
      expect(
        await page.evaluate(() => window.nativeProbe.screen.playerName.editing),
      ).toBe(false);
    });
    test("uncovering an unchanged native editor restores typing without remounting", async ({
      page,
    }) => {
      const states = await page.evaluate(async (url) => {
        const { CanvasTextInput, CanvasButton } = (await import(
          url
        )) as typeof import("@simpludify/web");
        const f = window.nativeProbe;
        const field = CanvasTextInput(
          { label: "Cover test" },
          { width: 156, height: 44, shrink: 0 },
        );
        const cover = CanvasButton("Block", () => {}, {
          width: 156,
          height: 44,
          shrink: 0,
        });
        f.screen.root.clear();
        f.screen.root.add(field, cover);
        f.tick();
        const input = f.game.element.querySelector<HTMLInputElement>(
          'input[aria-label="Cover test"]',
        );
        if (!input) throw Error("Expected a mounted editor");
        const disabled = [input.disabled];
        cover.setPresentation({ offsetY: field.bounds.y - cover.bounds.y });
        f.tick();
        disabled.push(input.disabled);
        cover.setPresentation({ opacity: 0 });
        f.tick();
        disabled.push(input.disabled);
        cover.setPresentation({ opacity: 1 });
        f.tick();
        disabled.push(input.disabled);
        cover.setPresentation({ offsetY: 0 });
        f.tick();
        disabled.push(input.disabled);
        return { disabled, mounted: input.isConnected };
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      expect(states).toEqual({
        disabled: [false, true, false, true, false],
        mounted: true,
      });
      const field = page.getByRole("textbox", {
        name: "Cover test",
        exact: true,
      });
      await field.fill("restored");
      await expect(field).toHaveValue("restored");
    });
    test("a staged Canvas presentation cannot clear logical focus on window blur", async ({
      page,
    }) => {
      const result = await page.evaluate(async (url) => {
        const { Scene, CanvasButton, CanvasUI, CanvasPanel, PointerRouting } =
          (await import(url)) as typeof import("@simpludify/web");
        const { game } = window.nativeProbe;
        const { renderer } = game as unknown as {
          renderer: import("@simpludify/web").PixiRenderer;
        };
        const scene = new Scene("staged");
        const button = CanvasButton("Staged", () => {});
        const ui = new CanvasUI(scene, CanvasPanel([button]));
        ui.layout(300, 200, () => ({ width: 60, height: 20 }));
        ui.focus(button);
        const routing = new PointerRouting();
        const staged = renderer.prepareCanvasUI(ui, routing);
        window.dispatchEvent(new Event("blur"));
        const retained = ui.focusedNode === button;
        const mirrors = game.element.querySelectorAll(
          ".s-canvas-accessibility",
        ).length;
        staged.dispose();
        staged.dispose();
        const subscriptions = ui.diagnostics.subscriptions;
        routing.dispose();
        scene.dispose();
        return { retained, mirrors, subscriptions };
      }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
      expect(result).toEqual({ retained: true, mirrors: 1, subscriptions: 0 });
    });
    test("later Canvas controls retain paint and pointer priority over native editors", async ({
      page,
    }) => {
      const point = await page.evaluate(() => {
        const f = window.nativeProbe,
          overlap = f.overlap();
        return f.center(overlap.cover);
      });
      await expect(
        page.getByRole("textbox", { name: "Overlap input", exact: true }),
      ).toBeFocused();
      await page.mouse.click(point.x, point.y);
      expect(
        await page.evaluate(() => window.nativeProbe.coveredClicks()),
      ).toBe(1);
      await page.evaluate(() => window.nativeProbe.tick());
      await expect(
        page.getByRole("textbox", { name: "Overlap input", exact: true }),
      ).not.toBeFocused();
    });
  });
