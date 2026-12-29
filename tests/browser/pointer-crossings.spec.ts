import { expect, test } from "@playwright/test";
import type { PointerInfo } from "@simpludify/web";

test("interpolates a screen crossing from real pointer snapshots", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading")).toBeVisible();
  await page.evaluate(async (url) => {
    const { PointerDown, PointerUp, pointerCrossings } = (await import(
      url
    )) as typeof import("@simpludify/web");
    const { pointer } = window.demo;
    let start: PointerInfo | undefined;
    pointer.events.on(PointerDown, (event) => {
      start = event;
    });
    pointer.events.on(PointerUp, (end) => {
      if (!start) return;
      const [hit] = pointerCrossings(start, end, {
        axis: "x",
        lines: [start.screen.x + 20],
      });
      if (
        hit &&
        start.time !== undefined &&
        end.time !== undefined &&
        hit.time !== undefined
      )
        document.body.dataset.crossing = JSON.stringify([
          hit.fraction,
          hit.screen.x - start.screen.x,
          hit.time >= start.time && hit.time <= end.time,
        ]);
    });
  }, `/@fs/${process.cwd()}/packages/web/src/index.ts`);
  const box = await page.getByLabel("Game world").boundingBox();
  if (!box) throw Error("Missing game surface");
  const x = Math.floor(box.x + box.width / 2);
  const y = Math.floor(box.y + box.height * 0.6);
  await page.mouse.move(x - 20, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y);
  await page.mouse.up();
  await expect(page.locator("body")).toHaveAttribute(
    "data-crossing",
    "[0.5,20,true]",
  );
});
